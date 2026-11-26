import { createApp } from './app.js';
import { connectDb } from './db.js';

const port = Number(process.env.PORT ?? 3001);

await connectDb();
createApp().listen(port, () => {
  console.log(`HW2 swipe API listening on http://localhost:${port}`);
});
