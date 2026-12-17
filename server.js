const app = require("./api/index");

const PORT = process.env.PORT || 3003;

app.listen(PORT, () => {
  console.log(`PixelTrack running at http://localhost:${PORT}`);
});
