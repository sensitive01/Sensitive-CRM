const mongoose = require('mongoose');
require('dotenv').config({path: './.env'});
mongoose.connect(process.env.MONGO_URI).then(async () => {
  const Attendance = require('./models/attendanceModel');
  const atts = await Attendance.find().sort({createdAt: -1}).limit(10);
  atts.forEach(a => console.log('Date:', a.date, 'LoginTime:', a.logintime, 'CreatedAt:', a.createdAt));
  process.exit(0);
});
