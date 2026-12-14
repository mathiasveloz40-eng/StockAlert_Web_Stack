import 'dotenv/config';
import { createApp } from './app';

const app = createApp();
const PORT = Number(process.env.PORT || 3000);

app.listen(PORT, () => {
  console.log(`StockAlert Web API (TS) corriendo en http://localhost:${PORT}`);
});