import cors from 'cors';
import express from 'express';
import healthRoutes from './routes/health';
import formSchemaRoutes from './routes/formSchema';
import patientRecordsRoutes from './routes/patientRecords';

const app = express();

const corsOrigin = process.env.CORS_ORIGIN;
app.use(
  cors({
    origin:
      !corsOrigin || corsOrigin === '*'
        ? true
        : corsOrigin.split(',').map((origin: string) => origin.trim()),
  }),
);
app.use(express.json({ limit: '1mb' }));

app.use(healthRoutes);
app.use(formSchemaRoutes);
app.use(patientRecordsRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

export default app;
