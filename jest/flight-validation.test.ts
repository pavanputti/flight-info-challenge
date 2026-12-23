import { FormControl } from '@angular/forms';
import {
  airlineName,
  flightNumber,
  arrivalDate,
} from '../src/app/flight-validation';

describe('Airline names', () => {
  it.each([
    '9 Air',
    'Air-India',
    'Jet2',
    'Air Caraïbes',
    '  Delta Airlines  ',
    'A&B',
    'O’Connor Air',
    "O'Hare Air",
    'St. Barth Commuter',
    '日本航空',
  ])('accepts %s', (name) => {
    expect(airlineName(new FormControl(name))).toBeNull();
  });
  it.each([
    ['', 'required'],
    ['  ', 'required'],
    ['!@#@!@#$#@', 'symbolsOnly'],
    ['---', 'symbolsOnly'],
    ['#a', 'leadingSymbol'],
    [' @Delta', 'leadingSymbol'],
    ['-Jet', 'leadingSymbol'],
    ['12345', 'noLetters'],
    ['Delta@Air', 'symbol'],
    ['Delta🛩', 'symbol'],
  ])('explains %s', (name, reason) => {
    expect(airlineName(new FormControl(name))).toHaveProperty(reason);
  });
});
describe('Flight numbers', () => {
  it.each([
    'DL 204',
    'dl204',
    'DL-204',
    ' B6 123 ',
    '6E101',
    '204',
    'AA1234A',
    'BAW 987',
    '0001',
    'DL 1',
  ])('accepts %s', (value) => {
    expect(flightNumber(new FormControl(value))).toBeNull();
  });
  it.each([
    ['', 'required'],
    ['  ', 'required'],
    ['!@#@!@#$#@', 'symbolsOnly'],
    ['---', 'symbolsOnly'],
    ['DL', 'incomplete'],
    ['B6', 'incomplete'],
    ['DL 12345', 'tooManyDigits'],
    ['DL12345', 'tooManyDigits'],
    ['123456', 'tooManyDigits'],
    ['DL--204', 'hyphens'],
    ['DL 12 34', 'format'],
    ['#DL204', 'symbol'],
    ['@123', 'symbol'],
    ['DL@204', 'symbol'],
  ])('explains %s', (value, reason) => {
    expect(flightNumber(new FormControl(value))).toHaveProperty(reason);
  });
});
describe('Unsupported characters', () => {
  it('keeps each unsupported character once in input order', () => {
    expect(airlineName(new FormControl('A&B@#$@Air'))).toEqual({
      symbol: ['@', '#', '$'],
    });
    expect(flightNumber(new FormControl('DL@#$@204'))).toEqual({
      symbol: ['@', '#', '$'],
    });
  });
  it('keeps repeated symbols singular', () => {
    expect(airlineName(new FormControl('Delta!!!Air'))).toEqual({
      symbol: ['!'],
    });
  });
});
describe('Arrival dates', () => {
  it.each(['2028-02-29', '2028-03-01'])('accepts %s', (date) =>
    expect(arrivalDate(date, '2028-02-29')).toBeNull(),
  );
  it.each([
    ['', 'required'],
    ['2028-02-28', 'past'],
    ['2028-02-30', 'calendar'],
    ['2029-02-29', 'calendar'],
    ['not a date', 'calendar'],
  ])('explains %s', (date, reason) =>
    expect(arrivalDate(date, '2028-02-29')).toHaveProperty(reason),
  );
});
