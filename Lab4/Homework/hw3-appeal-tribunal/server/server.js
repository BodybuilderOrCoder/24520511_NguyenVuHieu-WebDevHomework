import { createApp } from './app.js';
import { connectDb } from './db.js';

const port = Number(process.env.PORT ?? 3002);

await connectDb();
createApp().listen(port, () => {
  console.log(`HW3 tribunal API listening on http://localhost:${port}`);
});
