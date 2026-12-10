import 'dotenv/config';
import app from './app';

const port = Number(process.env.PORT || 3000);

app.listen(port, () => {
  console.log(`PP2 backend listening on http://localhost:${port}`);
});
