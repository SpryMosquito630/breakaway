const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { getPngInfo } = require("@expo/image-utils");

// Check release inputs, or pass a generated AppIcon.appiconset directory to
// verify the native catalog produced by Expo prebuild as well.
async function main() {
  const root = path.resolve(__dirname, "../..");
  const config = require(path.join(root, "app.json")).expo;
  assert.equal(config.icon, "./assets/icon.png");
  assert.equal(config.ios.icon, config.icon);
  assert.equal(config.android.adaptiveIcon.backgroundImage, undefined);
  assert.equal(config.android.adaptiveIcon.monochromeImage, undefined);
  const master = await getPngInfo(path.join(root, config.icon));
  function opaque(image, name) {
    assert.equal(image.data.length, image.width * image.height * 4);
    for (let i = 3; i < image.data.length; i += 4)
      assert.equal(image.data[i], 255, `${name}: transparent pixel ${i >> 2}`);
  }
  assert.equal(master.width, 1024);
  assert.equal(master.height, 1024);
  opaque(master, "iOS master");
  const foreground = await getPngInfo(
    path.join(root, config.android.adaptiveIcon.foregroundImage),
  );
  assert.equal(foreground.width, 1024);
  assert.equal(foreground.height, 1024);
  assert.deepEqual(
    foreground.data,
    master.data,
    "Android must use the final master pixels",
  );
  const favicon = await getPngInfo(path.join(root, config.web.favicon));
  assert.equal(favicon.width, 48);
  assert.equal(favicon.height, 48);
  opaque(favicon, "favicon");
  if (process.argv[2]) {
    const catalog = path.resolve(process.argv[2]);
    const contents = JSON.parse(fs.readFileSync(path.join(catalog, "Contents.json")));
    assert.ok(contents.images.length > 0);
    for (const entry of contents.images) {
      assert.ok(entry.filename, "Every native icon entry needs an image");
      const generated = await getPngInfo(path.join(catalog, entry.filename));
      assert.equal(generated.width, 1024);
      assert.equal(generated.height, 1024);
      opaque(generated, entry.filename);
      assert.deepEqual(
        generated.data,
        master.data,
        `${entry.filename}: native icon differs from master`,
      );
      console.log(
        `Verified native icon: ${entry.filename} (${entry.size}, ${entry.idiom})`,
      );
    }
  }
  const sha256 = createHash("sha256")
    .update(fs.readFileSync(path.join(root, config.icon)))
    .digest("hex");
  console.log(`Release icon family verified; master SHA-256 ${sha256}`);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
