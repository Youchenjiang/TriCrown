import { Sight, readNet } from '../../src/games/net';

describe('A net that was written down', () => {
  // Bytes 127, -127, 0 for the first layer, and so on: one neuron after the other
  const bytes = [127, -127, 0, 0, 127, 0, 0, 127, 0, 0, 127, -127, -127, 127, 0, 0];
  const weights = Buffer.from(Int8Array.from(bytes).buffer).toString('base64').replace(/=+$/, '');
  const net = readNet({
    inputs: 1,
    sizes: [2, 2, 2],
    scales: '2 0 1 1 1 3 1 1',
    weights,
  });

  it('should be read as it was meant', () => {
    expect([...net.first]).toEqual([2, -2]);
    expect([...net.firstBias]).toEqual([0, 0]);
    expect([...net.second]).toEqual([1, 0, 0, 1]);
    expect([...net.third]).toHaveLength(4);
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
