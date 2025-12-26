import '../lib/env.js';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Note: Using upsert to preserve existing data and snapshots

  // Create default admin user
  console.log('👤 Creating default admin user...');
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@webcam-archives.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        password: hashedPassword,
        name: 'Admin',
        role: 'ADMIN',
      },
    });
    console.log(`✅ Created admin user: ${admin.email}`);
    console.log(`   Default password: ${adminPassword}`);
    console.log('   ⚠️  IMPORTANT: Change this password after first login!');
  } else {
    console.log(`⏩ Admin user already exists: ${existingAdmin.email}`);
  }

  // Read webcam sources from environment variable
  const webcamSources = process.env.WEBCAM_SOURCES;

  if (!webcamSources) {
    console.error('❌ WEBCAM_SOURCES environment variable is not set');
    console.log('Please create a .env file with WEBCAM_SOURCES defined');
    console.log(
      'Example: WEBCAM_SOURCES=https://example.com/cam1.jpg,https://example.com/cam2.jpg'
    );
    process.exit(1);
  }

  // Parse comma-separated URLs
  const urls = webcamSources
    .split(',')
    .map((url) => url.trim())
    .filter((url) => url.length > 0);

  if (urls.length === 0) {
    console.error('❌ No valid webcam URLs found in WEBCAM_SOURCES');
    process.exit(1);
  }

  console.log(`📷 Found ${urls.length} webcam source(s) in WEBCAM_SOURCES`);

  // Create webcams from environment variable
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];

    // Check if webcam already exists
    const existing = await prisma.webcam.findUnique({
      where: { url },
    });

    if (existing) {
      console.log(`⏩ Skipping existing webcam: ${existing.name} (${url})`);
      continue;
    }

    // Extract a name from the URL (last part of the path without extension)
    const urlParts = url.split('/');
    const filename = urlParts[urlParts.length - 1];
    const nameWithoutExt = filename.replace(/\.[^/.]+$/, '');
    const name = `Webcam ${i + 1} - ${nameWithoutExt}`;

    const webcam = await prisma.webcam.create({
      data: {
        name,
        url,
        refreshRate: 900,
      },
    });

    console.log(`✅ Created webcam: ${webcam.name}`);
    console.log(`   URL: ${url}`);
  }

  console.log('✨ Seeding completed!');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
