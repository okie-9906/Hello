const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const OUTPUT_DIR = './video-frames';
const VIDEO_FILE = './lost-animation.mp4';
const FPS = 30;
const DURATION = 45; // seconds
const RESOLUTION = { width: 1920, height: 1080 };

async function generateVideoFrames() {
  console.log('🎬 Starting video generation...');
  
  // Create output directory
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport(RESOLUTION);

  // Load the HTML file
  const htmlPath = `file://${path.resolve('./lost-animation.html')}`;
  await page.goto(htmlPath, { waitUntil: 'networkidle0' });

  const totalFrames = FPS * DURATION;
  console.log(`📹 Capturing ${totalFrames} frames at ${FPS}fps...`);

  for (let frame = 0; frame < totalFrames; frame++) {
    const currentTime = frame / FPS;
    
    // Inject current time into the animation
    await page.evaluate((time) => {
      const elapsed = time;
      window.currentSimulatedTime = elapsed;
      
      // Update the animation state
      const lyrics = [
        { time: 0, text: "Lonely streets where shadows fall" },
        { time: 3, text: "Storm clouds gathering through it all" },
        { time: 6, text: "Dreams dissolve like morning mist" },
        { time: 9, text: "Night descends, I'm lost in this" },
        { time: 12, text: "Echo of your whispered name" },
        { time: 15, text: "Hearts are breaking just the same" },
        { time: 18, text: "Minds spinning round and round" },
        { time: 21, text: "Pain without a single sound" },
        { time: 24, text: "Hope is fading, slipping through" },
        { time: 27, text: "Light is gone, I'm searching for you" },
        { time: 30, text: "Memories dance in the dark" },
        { time: 33, text: "Lost and trying just to spark" },
        { time: 36, text: "One more chance to find the way" },
        { time: 39, text: "Lost but hoping for the day" },
        { time: 42, text: "LOST..." }
      ];

      let nextIndex = -1;
      for (let i = lyrics.length - 1; i >= 0; i--) {
        if (elapsed >= lyrics[i].time) {
          nextIndex = i;
          break;
        }
      }

      document.querySelectorAll('.lyric-line').forEach((line, index) => {
        line.classList.remove('active', 'prev');
        if (index === nextIndex) {
          line.classList.add('active');
        } else if (index < nextIndex) {
          line.classList.add('prev');
        }
      });

      // Update time display
      const mins = Math.floor(elapsed / 60);
      const secs = elapsed % 60;
      const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;
      const timeDisplay = document.getElementById('time');
      if (timeDisplay) timeDisplay.textContent = timeStr;
    }, currentTime);

    const framePath = path.join(OUTPUT_DIR, `frame-${String(frame).padStart(6, '0')}.png`);
    await page.screenshot({ path: framePath, type: 'png' });

    if ((frame + 1) % 30 === 0) {
      console.log(`✅ Captured ${frame + 1}/${totalFrames} frames`);
    }
  }

  await browser.close();
  console.log('✨ Frame capture complete!');
}

async function generateMP4() {
  console.log('🎥 Encoding frames to MP4...');

  return new Promise((resolve, reject) => {
    const framePath = path.join(OUTPUT_DIR, 'frame-%06d.png');
    
    const ffmpeg = spawn('ffmpeg', [
      '-framerate', FPS.toString(),
      '-i', framePath,
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-crf', '23', // Quality (0-51, lower is better)
      '-y', // Overwrite output
      VIDEO_FILE
    ]);

    ffmpeg.stderr.on('data', (data) => {
      process.stderr.write(data);
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        console.log(`✅ Video created: ${VIDEO_FILE}`);
        resolve();
      } else {
        reject(new Error(`FFmpeg exited with code ${code}`));
      }
    });

    ffmpeg.on('error', (err) => {
      reject(err);
    });
  });
}

async function cleanup() {
  console.log('🧹 Cleaning up temporary frames...');
  const files = fs.readdirSync(OUTPUT_DIR);
  files.forEach(file => {
    fs.unlinkSync(path.join(OUTPUT_DIR, file));
  });
  fs.rmdirSync(OUTPUT_DIR);
  console.log('✨ Done!');
}

async function main() {
  try {
    await generateVideoFrames();
    await generateMP4();
    await cleanup();
    console.log(`\n🎉 Success! Your video is ready: ${VIDEO_FILE}`);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
