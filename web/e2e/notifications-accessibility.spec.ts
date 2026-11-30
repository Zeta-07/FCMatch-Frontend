import { test, expect, type Page, type Locator } from '@playwright/test';

// Synthetic local transport only. No imported spec, production fixture or real session.
// Keep this standalone source identical in web/e2e and mobile/e2e.
test.use({ trace: 'off', video: 'off' });

const stamp = '2026-11-28T12:00:00.000Z';
const id = (n: number) => `f47ac10b-58cc-4372-a567-${String(n).padStart(12, '0')}`;
const screen = (page: Page) => page.locator('app-notifications-page:visible');
const rows = (page: Page) => screen(page).locator('ion-list ion-item');

function barrier() {
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}

async function stub(page: Page, theme: 'dark' | 'light') {
  await page.addInitScript((value) => localStorage.setItem('fcmatch-theme', value), theme);
  const state = {
    items: [1, 2].map((n) => ({
      id: id(n),
      type: 'match_created',
      target: { kind: 'match', id: id(n + 10) },
      createdAt: stamp,
      updatedAt: stamp,
      readAt: null as string | null,
    })),
    holdReadback: false,
    readbackArrived: barrier(),
    readbackRelease: barrier(),
  };
  await page.context().route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      return route.abort('blockedbyclient');
    if (!url.pathname.startsWith('/api/v1/')) return route.fallback();
    const headers = {
      'Access-Control-Allow-Origin': request.headers()['origin'] ?? '',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'authorization,content-type,x-csrf-token',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    };
    const send = (json: unknown, status = 200) => route.fulfill({ json, status, headers });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const proof = {
      csrfToken: 'synthetic-a11y-proof',
      csrfExpiresAt: new Date(Date.now() + 3600000).toISOString(),
    };
    if (url.pathname === '/api/v1/auth/csrf') return send(proof);
    if (url.pathname === '/api/v1/auth/refresh')
      return send({
        ...proof,
        accessToken: 'synthetic.a11y.access',
        tokenType: 'Bearer',
        expiresIn: 900,
        sessionExpiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
    if (url.pathname === '/api/v1/health')
      return send({ status: 'ok', service: 'fcmatch-api', database: 'connected' });
    if (url.pathname === '/api/v1/notifications/unread-count')
      return send({ unreadCount: state.items.filter((item) => !item.readAt).length });
    if (url.pathname === '/api/v1/notifications' && request.method() === 'GET') {
      if (state.holdReadback) {
        state.readbackArrived.release();
        await state.readbackRelease.wait;
      }
      const filter = url.searchParams.get('filter') ?? 'all';
      return send({
        items: state.items.filter(
          (item) => filter === 'all' || (filter === 'read') === Boolean(item.readAt),
        ),
        nextCursor: null,
      });
    }
    if (url.pathname === '/api/v1/notifications/read-all' && request.method() === 'POST') {
      const updatedCount = state.items.filter((item) => !item.readAt).length;
      state.items.forEach((item) => {
        item.readAt = stamp;
      });
      state.holdReadback = true;
      return send({ updatedCount });
    }
    const item = state.items.find(
      (value) => url.pathname === `/api/v1/notifications/${value.id}/read`,
    );
    if (item && request.method() === 'PATCH') {
      item.readAt = stamp;
      return send(item);
    }
    return send(
      { error: { code: 'NOT_FOUND', message: 'Ruta fuera del mock a11y.', details: [] } },
      404,
    );
  });
  return state;
}

// Sample CSS colors with the browser's own CSS Color parser (including color(),
// color-mix() and alpha), not a hand-written rgb regex or a hard-coded palette.
// Follow assigned slots AND shadow hosts to reach ion-item's painted native box.
async function contrast(
  locator: Locator,
  probe: 'text' | 'outline' | 'indicator' | 'selectedText' = 'text',
) {
  return locator.evaluate((element, kind) => {
    type RGBA = { r: number; g: number; b: number; a: number };
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Canvas color sampling unavailable');
    const parse = (value: string): RGBA => {
      if (!CSS.supports('color', value)) throw new Error(`Unsupported computed color: ${value}`);
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return { r: r / 255, g: g / 255, b: b / 255, a: a / 255 };
    };
    const over = (front: RGBA, back: RGBA): RGBA => {
      const a = front.a + back.a * (1 - front.a);
      if (!a) return { r: 0, g: 0, b: 0, a: 0 };
      const channel = (key: 'r' | 'g' | 'b') =>
        (front[key] * front.a + back[key] * back.a * (1 - front.a)) / a;
      return { r: channel('r'), g: channel('g'), b: channel('b'), a };
    };
    const parent = (node: Element): Element | null => {
      if (node.assignedSlot) return node.assignedSlot;
      if (node.parentElement) return node.parentElement;
      const root = node.getRootNode();
      return root instanceof ShadowRoot ? root.host : null;
    };
    const background = (start: Element | null): RGBA => {
      let result: RGBA = { r: 0, g: 0, b: 0, a: 0 };
      for (let node = start; node; node = parent(node)) {
        const css = getComputedStyle(node);
        // An opaque unread row shields Arena's gradient. Never silently treat an
        // exposed image/gradient as a flat color if that assumption later changes.
        if (css.backgroundImage !== 'none')
          throw new Error('Exposed background image needs a dedicated painted-surface sample');
        result = over(result, parse(css.backgroundColor));
        if (result.a >= 1) return result;
      }
      throw new Error('No opaque rendered ancestor; refusing to assume a canvas background');
    };
    const luminance = (color: RGBA) => {
      const linear = (channel: number) =>
        channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      return 0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
    };
    const segmentProbe = kind === 'indicator' || kind === 'selectedText';
    const indicator = segmentProbe
      ? element.shadowRoot?.querySelector('[part="indicator-background"]')
      : null;
    const native = segmentProbe ? element.shadowRoot?.querySelector('button[part="native"]') : null;
    if (segmentProbe && (!indicator || !native))
      throw new Error('Ionic segment public shadow parts unavailable');
    const painted = kind === 'indicator' ? indicator! : kind === 'selectedText' ? native! : element;
    const css = getComputedStyle(painted);
    let back = background(kind === 'outline' || kind === 'indicator' ? parent(painted) : painted);
    // iOS paints a full-height indicator behind the sibling native label; MD
    // paints only an underline. The indicator is NOT a DOM ancestor of that text.
    if (kind === 'selectedText' && element.classList.contains('ios')) {
      back = over(
        parse(getComputedStyle(indicator!).backgroundColor),
        background(parent(indicator!)),
      );
    }
    const ink = parse(
      kind === 'indicator'
        ? css.backgroundColor
        : kind === 'outline'
          ? css.outlineColor
          : css.color,
    );
    let indicatorOpacity = 1;
    if (kind === 'indicator') {
      for (let node: Element | null = painted; node && node !== element; node = parent(node))
        indicatorOpacity *= Number(getComputedStyle(node).opacity);
      ink.a *= indicatorOpacity;
    }
    const front = over(ink, back);
    const a = luminance(front),
      b = luminance(back);
    const largeText =
      parseFloat(css.fontSize) >= 24 ||
      (parseFloat(css.fontSize) >= 18.6667 && parseInt(css.fontWeight, 10) >= 700);
    return {
      ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      minimum: kind === 'outline' || kind === 'indicator' || largeText ? 3 : 4.5,
      indicatorOpacity,
      outlineWidth: parseFloat(css.outlineWidth),
      outlineStyle: css.outlineStyle,
      focusVisible: painted.matches(':focus-visible'),
    };
  }, probe);
}

for (const theme of ['dark', 'light'] as const) {
  test(`${theme}: contraste efectivo AA de fila no leída y foco nativo`, async ({ page }) => {
    await stub(page, theme);
    await page.goto('/notificaciones');
    await expect(rows(page)).toHaveCount(2);
    await expect(
      screen(page).getByRole('button', { name: 'Actualizar', exact: true }),
    ).toBeEnabled();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const row = rows(page).first();
    for (const selector of ['.reading-state', 'time', 'h3']) {
      const text = row.locator(selector);
      await expect(text).toBeVisible();
      const sample = await contrast(text);
      expect(
        sample.ratio,
        `${theme} ${selector}: contraste sobre fondo compuesto`,
      ).toBeGreaterThanOrEqual(sample.minimum);
    }
    const open = row.locator('ion-button').first().locator('button');
    const mark = row.locator('ion-button').nth(1).locator('button');
    // The Tab key, rather than a mouse click, establishes keyboard modality.
    await open.focus();
    await page.keyboard.press('Tab');
    await expect(mark).toBeFocused();
    const focus = await contrast(mark, 'outline');
    expect(focus.focusVisible).toBe(true);
    expect(focus.outlineStyle).not.toBe('none');
    expect(focus.outlineWidth).toBeGreaterThanOrEqual(2);
    expect(
      focus.ratio,
      `${theme}: contraste del outline nativo con su entorno`,
    ).toBeGreaterThanOrEqual(3);

    for (const mode of ['md', 'ios'] as const) {
      await page.goto(`/notificaciones?ionic:mode=${mode}`);
      await expect(rows(page)).toHaveCount(2);
      const selected = screen(page).locator('ion-segment-button[value="all"]');
      await expect(selected).toHaveClass(new RegExp(`\\b${mode}\\b`));
      await expect(selected.locator('button[part="native"]')).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(selected.locator('[part="indicator-background"]')).toBeVisible();
      await expect(
        screen(page).getByRole('button', { name: 'Actualizar', exact: true }),
      ).toBeEnabled();
      const indicator = await contrast(selected, 'indicator');
      expect(indicator.indicatorOpacity, `${theme}/${mode}: indicador seleccionado opaco`).toBe(1);
      expect(
        indicator.ratio,
        `${theme}/${mode}: indicador frente al fondo efectivo del segmento`,
      ).toBeGreaterThanOrEqual(3);
      const selectedText = await contrast(selected, 'selectedText');
      expect(
        selectedText.ratio,
        `${theme}/${mode}: etiqueta sobre el fondo seleccionado real`,
      ).toBeGreaterThanOrEqual(selectedText.minimum);
    }
  });
}

test('dark: foco vuelve a la bandeja tras marcar y abrir sin destino implementado', async ({
  page,
}) => {
  await stub(page, 'dark');
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/v1/notifications'))
      requests.push(`${request.method()} ${url.pathname} ${url.search}`);
  });
  await page.addInitScript(() => {
    const events: unknown[] = [];
    Object.assign(window, { focusDiagnostic: events });
    let focused: HTMLElement | undefined;
    for (const type of ['focusin', 'focusout', 'keydown', 'click'])
      document.addEventListener(
        type,
        (event) => {
          const target = event.composedPath()[0] as HTMLElement;
          const action = event
            .composedPath()
            .find((node) => node instanceof HTMLElement && node.tagName === 'ION-BUTTON') as
            HTMLElement | undefined;
          if (type === 'focusin') focused = target;
          events.push({
            at: performance.now(),
            type,
            key: (event as KeyboardEvent).key,
            target: target.tagName,
            action: action?.getAttribute('aria-label'),
            actionDisabled: action?.getAttribute('disabled'),
            nativeDisabled: target instanceof HTMLButtonElement ? target.disabled : undefined,
            text: target.textContent?.trim().slice(0, 80),
            connected: target.isConnected,
            busy: document.querySelector('[aria-busy]')?.getAttribute('aria-busy'),
          });
        },
        true,
      );
    new MutationObserver(() => {
      if (focused && !focused.isConnected) {
        events.push({ type: 'focused-node-detached', target: focused.tagName });
        focused = undefined;
      }
    }).observe(document, { subtree: true, childList: true });
  });
  try {
    await page.goto('/notificaciones');
    await expect(rows(page)).toHaveCount(2);
    await screen(page).locator('ion-segment-button[value="unread"]').click();
    const heading = screen(page).getByRole('heading', { name: 'Notificaciones', exact: true });
    const firstMark = rows(page).first().locator('ion-button').nth(1).locator('button');
    await expect(firstMark).toBeEnabled();
    await firstMark.focus();
    await page.keyboard.press('Enter');
    await expect(rows(page)).toHaveCount(1);
    await expect(heading).toBeFocused();
    const open = rows(page).first().locator('ion-button').first().locator('button');
    await expect(open).toBeEnabled();
    await open.focus();
    await page.keyboard.press('Enter');
    await expect(
      screen(page)
        .getByRole('status')
        .filter({ hasText: 'Esta sección todavía no está disponible' }),
    ).toBeVisible();
    await expect(heading).toBeFocused();
    await expect(page).toHaveURL(/\/notificaciones$/);
  } finally {
    console.info(
      'FOCUS_DIAGNOSTIC',
      JSON.stringify({
        requests,
        events: await page.evaluate(
          () => (window as unknown as { focusDiagnostic: unknown[] }).focusDiagnostic,
        ),
      }),
    );
  }
});

test('dark: no anuncia vacío mientras POST relee la bandeja con demora explícita', async ({
  page,
}) => {
  const state = await stub(page, 'dark');
  await page.goto('/notificaciones');
  await expect(rows(page)).toHaveCount(2);
  await screen(page).locator('ion-segment-button[value="unread"]').click();
  const markAll = screen(page).getByRole('button', {
    name: 'Marcar todas como leídas',
    exact: true,
  });
  await expect(markAll).toBeEnabled();
  try {
    await markAll.click();
    await state.readbackArrived.wait;
    await expect(screen(page).getByRole('status').filter({ hasText: 'Cargando' })).toBeVisible();
    await expect(screen(page).locator('[aria-busy="true"]')).toHaveCount(1);
    await expect(screen(page).locator('.inbox-empty')).toHaveCount(0);
    await expect(markAll).toBeDisabled();
    state.readbackRelease.release();
    await expect(screen(page).locator('.inbox-empty')).toContainText(
      'No tienes notificaciones sin leer.',
    );
    await expect(screen(page).locator('[aria-busy="true"]')).toHaveCount(0);
  } finally {
    state.readbackRelease.release();
  }
});
