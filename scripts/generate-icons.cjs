/**
 * PWA Icon Generator Script
 * 
 * This script creates placeholder SVG icons for PWA.
 * For production, replace these with actual PNG icons.
 * 
 * Recommended: Use a tool like https://realfavicongenerator.net/
 * to generate all required icon sizes from your logo.
 */

const fs = require('fs');
const path = require('path');

const ICONS_DIR = path.join(__dirname, '../public/icons');

// Ensure icons directory exists
if (!fs.existsSync(ICONS_DIR)) {
  fs.mkdirSync(ICONS_DIR, { recursive: true });
}

// Icon sizes needed for PWA
const sizes = [72, 96, 128, 144, 152, 192, 384, 512];

// Generate SVG placeholder for each size
const generateSVG = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#8B5CF6"/>
  <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="white" font-family="Arial, sans-serif" font-weight="bold" font-size="${size * 0.4}">Z</text>
</svg>`;

// Generate icons
sizes.forEach(size => {
  const svg = generateSVG(size);
  const filename = `icon-${size}x${size}.svg`;
  fs.writeFileSync(path.join(ICONS_DIR, filename), svg);
  console.log(`Created ${filename}`);
});

// Also create maskable versions
[192, 512].forEach(size => {
  const svg = generateSVG(size);
  const filename = `icon-maskable-${size}x${size}.svg`;
  fs.writeFileSync(path.join(ICONS_DIR, filename), svg);
  console.log(`Created ${filename}`);
});

console.log('\\nIcon generation complete!');
console.log('\\nIMPORTANT: For production, replace these SVG placeholders with actual PNG icons.');
console.log('Use https://realfavicongenerator.net/ to generate proper icons from your logo.');
