import express from "express";
import { run } from "./chat.js";

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

app.post("/message", async (req, res) => {
  const { message } = req.body;
  const history = await run(message);
  res.status(201).json({
    messages: history,
  });
});

app.listen(PORT, () => {
  console.log(`Server is running on PORT ${PORT}`);
});
