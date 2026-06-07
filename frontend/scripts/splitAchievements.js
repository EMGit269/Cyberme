const path = require("path");

const config = {
  input: path.join(__dirname, "..", "assets", "achievement_grid.png"),
  outputDir: path.join(__dirname, "..", "public", "achievements"),
  columns: 10,
  rows: 5,
  outputSize: 256,
  cropPadding: 4,
  backgroundRemoveThreshold: 246,
  yRanges: [[23, 164], [249, 389], [489, 620], [703, 820], [869, 982]],
  xRanges: [
    [[32, 164], [198, 331], [362, 495], [527, 658], [685, 815], [844, 977], [996, 1129], [1145, 1278], [1282, 1403], [1408, 1526]],
    [[32, 162], [191, 325], [353, 491], [520, 652], [682, 809], [839, 965], [983, 1109], [1130, 1256], [1269, 1394], [1401, 1523]],
    [[20, 141], [167, 288], [329, 449], [483, 604], [633, 754], [784, 904], [937, 1059], [1088, 1209], [1237, 1359], [1389, 1509]],
    [[20, 125], [170, 273], [325, 428], [475, 578], [625, 728], [774, 877], [926, 1029], [1083, 1186], [1233, 1335], [1382, 1485]],
    [[19, 123], [170, 272], [324, 427], [474, 577], [624, 727], [773, 876], [925, 1028], [1082, 1185], [1232, 1334], [1382, 1484]]
  ]
};

async function main() {
  let sharp;
  try {
    sharp = require("sharp");
  } catch {
    console.log("splitAchievements.js 已预留：如需重新切图，请先安装 sharp，或继续使用当前已生成的 public/achievements PNG 资源。");
    console.log(config);
    return;
  }

  const image = sharp(config.input).ensureAlpha();

  await Promise.all(
    Array.from({ length: config.columns * config.rows }, async (_, index) => {
      const row = Math.floor(index / config.columns);
      const col = index % config.columns;
      const [leftRaw, rightRaw] = config.xRanges[row][col];
      const [topRaw, bottomRaw] = config.yRanges[row];
      const left = Math.max(0, leftRaw - config.cropPadding);
      const top = Math.max(0, topRaw - config.cropPadding);
      const width = rightRaw - leftRaw + config.cropPadding * 2;
      const height = bottomRaw - topRaw + config.cropPadding * 2;
      const output = path.join(config.outputDir, `achievement_${String(index + 1).padStart(3, "0")}.png`);

      await image
        .clone()
        .extract({ left, top, width, height })
        .trim({ background: "#ffffff", threshold: 12 })
        .resize({
          width: config.outputSize,
          height: config.outputSize,
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
          kernel: "nearest"
        })
        .png({ compressionLevel: 9 })
        .toFile(output);
    })
  );

  console.log(`已切出 ${config.columns * config.rows} 个城市成就徽章。`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
