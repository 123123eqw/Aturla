import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRODUCT_SIZE = 256; // Optimal size for product images
const BANNER_WIDTH = 1200; // Banner width
const BANNER_HEIGHT = 480; // Banner height
const QUALITY = 80; // WebP quality

async function optimizeImages() {
  const publicDir = path.join(__dirname, '..', 'public');
  const productsDir = path.join(publicDir, 'images', 'products');
  const bannersDir = path.join(publicDir, 'images');

  console.log('🖼️  Starting image optimization...\n');

  // Optimize product images
  if (fs.existsSync(productsDir)) {
    const productFiles = fs.readdirSync(productsDir).filter(f => f.endsWith('.png') || f.endsWith('.jpg') || f.endsWith('.jpeg'));
    
    console.log(`📦 Found ${productFiles.length} product images to optimize\n`);

    for (const file of productFiles) {
      const inputPath = path.join(productsDir, file);
      const outputName = file.replace(/\.(png|jpg|jpeg)$/i, '.webp');
      const outputPath = path.join(productsDir, outputName);

      try {
        const stats = fs.statSync(inputPath);
        const originalSize = (stats.size / 1024).toFixed(1);

        await sharp(inputPath)
          .resize(PRODUCT_SIZE, PRODUCT_SIZE, {
            fit: 'contain',
            background: { r: 255, g: 255, b: 255, alpha: 0 }
          })
          .webp({ quality: QUALITY })
          .toFile(outputPath);

        const newStats = fs.statSync(outputPath);
        const newSize = (newStats.size / 1024).toFixed(1);
        const savings = ((1 - newStats.size / stats.size) * 100).toFixed(0);

        console.log(`✅ ${file} → ${outputName}`);
        console.log(`   ${originalSize} KiB → ${newSize} KiB (${savings}% smaller)\n`);
      } catch (err) {
        console.error(`❌ Error processing ${file}:`, err.message);
      }
    }
  }

  // Optimize banner images
  const bannerFiles = fs.readdirSync(bannersDir).filter(f => f.startsWith('banner-') && (f.endsWith('.png') || f.endsWith('.jpg')));
  
  if (bannerFiles.length > 0) {
    console.log(`\n🎨 Found ${bannerFiles.length} banner images to optimize\n`);

    for (const file of bannerFiles) {
      const inputPath = path.join(bannersDir, file);
      const outputName = file.replace(/\.(png|jpg|jpeg)$/i, '.webp');
      const outputPath = path.join(bannersDir, outputName);

      try {
        const stats = fs.statSync(inputPath);
        const originalSize = (stats.size / 1024).toFixed(1);

        await sharp(inputPath)
          .resize(BANNER_WIDTH, BANNER_HEIGHT, {
            fit: 'cover'
          })
          .webp({ quality: QUALITY })
          .toFile(outputPath);

        const newStats = fs.statSync(outputPath);
        const newSize = (newStats.size / 1024).toFixed(1);
        const savings = ((1 - newStats.size / stats.size) * 100).toFixed(0);

        console.log(`✅ ${file} → ${outputName}`);
        console.log(`   ${originalSize} KiB → ${newSize} KiB (${savings}% smaller)\n`);
      } catch (err) {
        console.error(`❌ Error processing ${file}:`, err.message);
      }
    }
  }

  console.log('\n🎉 Image optimization complete!');
  console.log('📝 Remember to update your code to use .webp images with .png fallback');
}

optimizeImages().catch(console.error);
