const express = require('express');
const userController = require(`${__controller}/user`);
const authController = require(`${__controller}/auth`);
const usersController = require(`${__controller}/users`);
const citiesController = require(`${__controller}/cities`);
const parksController = require(`${__controller}/parks`);
const groupsController = require(`${__controller}/groups`);
const studentsController = require(`${__controller}/students`);
const classesController = require(`${__controller}/classes`);
const attendanceController = require(`${__controller}/attendance`);
const analyticsController = require(`${__controller}/analytics`);
const activitiesController = require(`${__controller}/activities`);
const reportsController = require(`${__controller}/reports`);

const router = express.Router();
require(`${__routes}/user`)(router, userController);
require(`${__routes}/auth`)(router, authController);
require(`${__routes}/users`)(router, usersController);
require(`${__routes}/cities`)(router, citiesController);
require(`${__routes}/parks`)(router, parksController);
require(`${__routes}/groups`)(router, groupsController);
require(`${__routes}/students`)(router, studentsController);
require(`${__routes}/classes`)(router, classesController);
require(`${__routes}/attendance`)(router, attendanceController);
require(`${__routes}/analytics`)(router, analyticsController);
require(`${__routes}/activities`)(router, activitiesController);
require(`${__routes}/reports`)(router, reportsController);

module.exports = router;
