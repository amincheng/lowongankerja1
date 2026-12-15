import { startPromotionMaintenance } from './modules/promotions/reminders.js';
import { app } from './app.js';

const port = process.env.PORT || 3001;
app.listen(port, () => {
  startPromotionMaintenance();
  console.log('Lowongan1 API berjalan pada port ' + port);
});
