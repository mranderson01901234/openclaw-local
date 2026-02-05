import app from './server';

const PORT = 4545;

app.listen(PORT, () => {
  console.log(`agent API listening on port ${PORT}`);
});
