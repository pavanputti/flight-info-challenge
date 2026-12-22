import { extractFlight } from '../src/app/confirmation';

describe('flight confirmation reader', () => {
  it('uses the arrival rather than the departure and ignores passenger names', () => {
    expect(
      extractFlight(
        'Passenger: John Smith\nDelta DL 204\nDeparture: Jan 20, 2030 9:12 PM\nArrival: Jan 21, 2030 12:05 AM\nGuests: 2',
      ),
    ).toEqual({
      airline: 'Delta Air Lines',
      flightNumber: 'DL 204',
      arrivalDate: '2030-01-21',
      arrivalTime: '00:05',
      numOfGuests: 2,
    });
  });
  it('reads Spanish dates and a 24 hour clock', () => {
    expect(
      extractFlight('Vuelo IB123\nLlegada: 5 de abril de 2030 18:40'),
    ).toMatchObject({
      flightNumber: 'IB 123',
      arrivalDate: '2030-04-05',
      arrivalTime: '18:40',
    });
  });
  it('leaves ambiguous or impossible dates for the guest', () => {
    expect(extractFlight('Arrival: 04/05/2030')).toEqual({});
    expect(extractFlight('Arrival: 2030-02-31')).toEqual({});
    expect(extractFlight('Departure 2030-03-01 17:00')).toEqual({});
  });
  it('asks for one segment at a time', () => {
    expect(() => extractFlight('AA 123\nAA 456')).toThrow('segments');
  });
});
