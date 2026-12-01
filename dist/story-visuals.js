'use strict';

const storySceneShots = {
  backHome: 'room-return',
  ji: 'room-mid',
  scan: 'ji',
  temperature: 'thermostat',
  recall: 'yumi',
  control: 'room-face',
  clearance: 'higgs-close',
  refuse: 'bike',
  anger: 'yumi',
  roadB: 'road-rider',
  roadC: 'road-front',
  recallFall: 'impact',
  review: 'room-mid',
  settled: 'yumi',
};

const investigationShots = {
  symptoms: {
    start: 'room-mid',
    details: {
      'Проверить комнату': 'room-windows',
      'Проверить себя': 'body',
      'Термостат': 'thermostat',
      'Окно и дождь': 'rain',
      'Чай на столе': 'tea',
      'Озноб по всему телу': 'room-face',
    },
    clues: {
      'История отопления': ['heating', 'thermostat', 'body'],
      'Проверить окно': ['room-windows', 'rain', 'room-face'],
      'Тепло в комнате': ['room-mid', 'body', 'tea'],
      'Источник холода': ['room-windows', 'road-rider', 'body'],
      'Что чувствует тело': ['body', 'room-face', 'yumi'],
    },
  },
  assignmentTrace: {
    start: 'office-door',
    details: {
      'Открыть запись замера': 'map',
      'Вспомнить поручение': 'office',
      'Запись детектора': 'map-point',
      'Карта участка': 'badlands',
      'Доклад дежурного': 'office-door',
      'Указания Тесс': 'tess',
    },
    clues: {
      'Время сигнала': ['office-door', 'map', 'tess'],
      'Метка на карте': ['map-point', 'map', 'badlands'],
      'Что засёк детектор': ['map', 'map-point', 'office-door'],
      'Район поиска': ['road-wide', 'map-point', 'badlands'],
      'Задача Юми': ['office', 'map-point', 'tess'],
    },
  },
  departureTrace: {
    start: 'bike',
    details: {
      'Восстановить выезд': 'gate',
      'Вспомнить ссору': 'higgs-close',
      'Мотоцикл': 'bike',
      'Старая веха': 'badlands',
      'Начало разговора': 'higgs',
      'Последняя реплика': 'witness',
    },
    clues: {
      'Момент старта': ['gate', 'bike', 'witness'],
      'Сигнал у вехи': ['road-front', 'road-rider', 'map-point'],
      'Разрыв в памяти': ['road-wide', 'bike', 'higgs-close'],
      'О чём Юми думала в пути': ['road-rider', 'higgs-close', 'road-front'],
      'Конец разговора': ['higgs-close', 'higgs', 'gate'],
    },
  },
  returnTrace: {
    start: 'room-return',
    details: {
      'Восстановить дорогу': 'road-wide',
      'Проверить возвращение': 'door',
      'Участок у вехи': 'badlands',
      'Огни Мирополиса': 'city-lights',
      'Дверь квартиры': 'helmet',
      'Рассказ Джи': 'ji',
    },
    clues: {
      'Сбой записи': ['impact', 'road-rider', 'road-wide'],
      'Въезд в город': ['city', 'city-lights', 'room-face'],
      'Пропущенный отрезок': ['room-return', 'helmet', 'body'],
      'Кто видел возвращение': ['room-mid', 'door', 'ji'],
      'Первый кадр гостиной': ['room-return', 'tea', 'room-face'],
    },
  },
};
