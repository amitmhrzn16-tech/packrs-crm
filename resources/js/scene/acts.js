// What happens in the sign-in page's scene. This act is packrscourier.com.np's (repo packrs-site-cinematic, resources/js/scene).
// t is seconds, dt the last step, gone how far the opening has scrolled away (0 to 1).
const { sin, abs } = Math;

/** Three lengths of the same street, always with the view in the middle of them. */
const lay = (street, more, long, way) => {
  const x = ((way + long / 2) % long) - long / 2;
  [more[0], street, more[1]].forEach((c, i) => { c.position.x = (i - 1) * long - x; });
};

/** Same-day: the street never stops, and the day turns to evening as you scroll. */
function sameDay(s) {
  const street = s.get('street');
  const rider = s.get('rider');
  const long = s.about.loop;
  const more = [-1, 1].map(() => { const c = street.clone(); s.scene.add(c); return c; });
  s.shadow(rider, 3, 1.3);
  s.end(() => s.top.style.removeProperty('--dusk'));
  let way = 0;
  let speed = 7;
  s.tick((t, dt, gone) => {
    way = (way + dt * speed) % long;
    lay(street, more, long, way);
    rider.position.y = abs(sin(t * 11)) * 0.035;
    rider.rotation.x = sin(t * 1.3) * 0.05;
    rider.position.z = sin(t * 0.6) * 0.5;
    s.tint('#6a6fae', gone * 1.1 > 1 ? 1 : gone * 1.1);
    s.top.style.setProperty('--dusk', gone.toFixed(3));
    s.view.yaw = -0.12 + sin(t * 0.3) * 0.1;
  });
  return { tap: () => { s.go(7, 22, { type: 'tween', duration: 1.4, repeat: 1, repeatType: 'reverse', onUpdate: (n) => { speed = n; } }); s.go(rider.rotation, { z: [0, 0.32, 0] }, { type: 'tween', duration: 0.9 }); } };
}

export const acts = { 'same-day-delivery': sameDay };
