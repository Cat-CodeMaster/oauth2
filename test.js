const express = require("express");
const app = express();

app.get("/", (req, res) => {
  res.send("✅ Hello from LAN test server!");
});

app.listen(3000, "192.168.1.229", () => {
  console.log("Test server running on http://192.168.1.229:3000");
});