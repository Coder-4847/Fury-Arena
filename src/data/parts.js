// What can be broken on a body. share = fraction of the hull it takes. cut = comes off, otherwise it is crippled in place.
const P = (key, label, share, cut = true) => ({ key, label, share, cut });
const LEGS = [P('legL', 'left leg', 0.27, false), P('legR', 'right leg', 0.27, false)];
const ARMS = [P('armL', 'left arm', 0.23), P('armR', 'right arm', 0.23)];
const PLANS = {
  robot: [...ARMS, P('head', 'head', 0.25), ...LEGS],
  brute: [...ARMS, P('tail', 'tail', 0.2), ...LEGS],
  beast: [P('tail', 'tail', 0.2), P('horns', 'horns', 0.25), ...LEGS],
};
const EXTRA = {
  hydravine: [P('neckL', 'left head', 0.17), P('neckR', 'right head', 0.17), P('tail', 'tail', 0.2), ...LEGS],
  silkgrave: [P('limbA', 'foreleg', 0.14), P('limbB', 'foreleg', 0.14), P('limbC', 'hind leg', 0.16), P('horns', 'fangs', 0.24), ...LEGS],
  skyrend: [P('wingL', 'left wing', 0.18), P('wingR', 'right wing', 0.18), P('tail', 'tail', 0.2), ...LEGS],
};
export const partsOf = (d) => EXTRA[d.id] || PLANS[d.plan];
/** Which parts a blow at this height can reach, most likely first. */
export const REACHES = {
  head: ['head', 'horns', 'neck', 'wing', 'arm'], chest: ['arm', 'wing', 'neck', 'limb', 'horns'], gut: ['arm', 'limb', 'tail', 'leg'], shin: ['leg', 'limb'],
};
