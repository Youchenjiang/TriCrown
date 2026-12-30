import { Sight, readNet } from '../../src/games/sight';

describe('A net that was written down', () => {
  // One row after the other: 127 is all of its scale
  const rows = [
    [127, -127, 0, 0], // The only thing it sees
    [0, 0, 0, 0],
    [127, 0, 0, 0], // From every neuron to those of the second layer
    [0, 127, 0, 0],
    [0, 0, 127, 0],
    [0, 0, 0, 127],
    [0, 0, 0, 0],
    [127, -127], // And on to the two answers
    [-127, 127],
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  const bytes = Int8Array.from(rows.flat());
  const weights = Buffer.from(bytes.buffer).toString('base64').replace(/=+$/, '');
  const net = readNet({
    inputs: 1,
    sizes: [4, 4, 2],
    scales: '2 0 1 1 1 1 0 3 1 0 0 0',
    weights,
  });

  it('should be read as it was meant', () => {
    expect([...net.first]).toEqual([2, -2, 0, 0]);
    expect([...net.firstBias]).toEqual([0, 0, 0, 0]);
    expect([...net.second.slice(0, 8)]).toEqual([1, 0, 0, 0, 0, 1, 0, 0]);
    expect([...net.third.slice(0, 4)]).toEqual([3, -3, -1, 1]);
    expect([...net.thirdBias]).toEqual([0, 0]);
  });

  it('should answer with chances, and the same however it gets there', () => {
    const sight = new Sight(net, 1);
    sight.add(0, 0.5);
    sight.add(0, 0.5);
    const [first, second] = sight.answer();
    expect(first + second).toBeCloseTo(1);
    expect(first).toBeGreaterThan(second);

    sight.begin();
    const nothing = sight.answer();
    sight.remember();
    sight.begin();
    sight.raise(0, 1);
    sight.raise(0, 0.4);
    expect(sight.answer()).toEqual([first, second]);
    sight.remember();
    sight.begin();
    expect(sight.answer()).toEqual(nothing);
  });
});
