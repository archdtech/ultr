import { writeFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const companies = [
  'liquid-death',
  'rover',
  'dsc',
  'final-boss',
  'playvs',
  'pray',
  'meundies',
  'mindset',
  'urban-remedy',
  'other'
];

const logoTemplate = (name) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <text x="50" y="50" text-anchor="middle" dominant-baseline="middle" font-family="Arial" font-size="12" fill="white">
    ${name}
  </text>
</svg>`;

const logosDir = join(__dirname, '..', 'public', 'logos');

for (const company of companies) {
  const filePath = join(logosDir, `${company}.svg`);
  await writeFile(filePath, logoTemplate(company));
  console.log(`Created ${filePath}`);
}
