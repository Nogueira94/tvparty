/** Abre a TV e o celular uma vez no Vite, para ele preparar as dependências com calma. */
import { launch } from './lib.mjs';

const browser = await launch();
try {
  const page = await browser.newPage();
  for (const path of ['/tv', '/join']) {
    await page.goto((process.env.DEV_URL ?? 'http://localhost:5173') + path, { timeout: 60_000 });
    await page.locator('#root button, #root input').first().waitFor({ timeout: 30_000 });
  }
} finally {
  await browser.close();
}
