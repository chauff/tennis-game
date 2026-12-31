import { createAnglers } from './anglers.js';
import { createSails } from './boats.js';
import { createCloudWhale } from './quirks/cloud-whale.js';
import { createMonkAngler } from './quirks/monk-angler.js';
import { createHandcarChase } from './quirks/handcar.js';
import { createVampire } from './quirks/vampire.js';
import { createCafeGuests } from './cafe-guests.js';
import { createDance } from './lakeland/dance.js';
import { createPyre } from './lakeland/pyre.js';
import { createCarryRace } from './quirks/carry-race.js';
import { createRaftBand } from './quirks/raft-band.js';
import { createBaker, createDogWalker, createMulledWine, createPipeSmoker } from './rooftops/regulars.js';
import { createLaundry } from './laundry.js';
import { createCatBurglar } from './quirks/cat-burglar.js';
import { createPainter } from './rooftops/painter.js';
import { createSweeps } from './quirks/sweeps.js';
import { createPassingTrain } from './railway/passing-train.js';
import { createBalloonFleet } from './sky/balloon.js';
import { createBells } from './bells.js';
import { createBirdfeeder } from './birdfeeder.js';
import { createBirds } from './birds.js';
import { createBusker } from './busker.js';
import { createCarriage } from './carriage.js';
import { createCatWalk } from './cat.js';
import { createDashers } from './dashers.js';
import { createDogs } from './dogs.js';
import { createFish } from './fish.js';
import { createTablao } from './flamenco/tablao.js';
import { createFlyingSanta } from './market/flying-santa.js';
import { createFalling } from './falling.js';
import { createCampfires } from './beach/campfires.js';
import { createInsects } from './insects.js';
import { createLanternParade } from './lantern-parade.js';
import { createLeafGust } from './leaf-gust.js';
import { createCrowd } from './market/crowd.js';
import { createMotes } from './motes.js';
import { createMoths } from './moths.js';
import { createFireflies } from './fireflies.js';
import { createBubbles } from './sea/bubbles.js';
import { createFishSchools } from './sea/school.js';
import { createGliders } from './sea/gliders.js';
import { createJellyfish } from './sea/jellyfish.js';
import { createVisitors } from './sea/visitors.js';
import { createFamilies } from './families.js';
import { createKitesurfers } from './beach/kitesurfers.js';
import { createFireworks } from './fireworks.js';
import { createVespas } from './vespas.js';
import { createBathers } from './bathers.js';
import { createBridgeJumpers } from './bridge-jumpers.js';
import { createLightning } from './lightning.js';
import { createHuskySled } from './winter/husky-sled.js';
import { createHikers } from './hikers.js';
import { createParagliders } from './paragliders.js';
import { createButterflies } from './butterflies.js';
import { createCows } from './alpine/cows.js';
import { createKiteChildren } from './kites.js';
import { createMouseRun } from './mouse.js';
import { createNetKeeper } from './net-keeper.js';
import { createOnlookers } from './onlookers.js';
import { createPassersBy } from './passers-by.js';
import { createPigeonFeeding } from './pigeon-feeding.js';
import { createLatecomers } from './hall/latecomers.js';
import { createPiper } from './piper.js';
import { createTorchProcession } from './torch-procession.js';
import { createTourGroup } from './tour-group.js';
import { createReindeerFeeding } from './reindeer-feeding.js';
import { createRowers } from './rowers.js';
import { createSealColony } from './seal.js';
import { createShoppers } from './shoppers.js';
import { createSkiers } from './skiers.js';
import { createSnowmanBuilders } from './snowman-builders.js';
import { createStoneThrower } from './stone-thrower.js';
import { createWaiter } from './waiter.js';
import { createGroomerRound } from './winter/groomer.js';
import { createBallArtist } from './quirks/ball-artist.js';
import { createBathtubBoat } from './quirks/bathtub.js';
import { createChariotTaxi } from './quirks/chariot-taxi.js';
import { createGiantDuck } from './quirks/giant-duck.js';
import { createOrganBubbles } from './quirks/organ-bubbles.js';
import { createCowGlider } from './quirks/cow-glider.js';
import { createFlamingos } from './quirks/flamingos.js';
import { createLivingStatue } from './quirks/living-statue.js';
import { createOctopusRider } from './quirks/octopus-rider.js';
import { createPeriscopeWatch } from './quirks/periscope.js';
import { createPenguins } from './quirks/penguins.js';
import { createPhoneBoat } from './quirks/phone-box.js';
import { createUmbrellaFlight } from './quirks/umbrella-flight.js';
import { createBedBoat } from './quirks/bed-boat.js';
import { createGiraffeWatch } from './quirks/giraffe.js';
import { createIceBearShow } from './quirks/ice-bear.js';
import { createSaucerVisit } from './quirks/saucer.js';
import { createJetWaiter } from './quirks/jet-waiter.js';
import { createLionSalon } from './quirks/lion-salon.js';
import { createZeusCloud } from './quirks/zeus-cloud.js';
import { createWaterBallet } from './quirks/water-ballet.js';
import { createCheeseRoller } from './quirks/cheese-roller.js';
import { createVacuumWitch } from './quirks/vacuum-witch.js';
import { createSneakyTree } from './quirks/sneaky-tree.js';
import { createBullBoat } from './quirks/bull-boat.js';

/**
 * Lebendige Extras, die ein Ort in `life` nur beim Namen nennt, zum Beispiel `{ asset: 'birds', kind: 'moewe' }`.
 * Jeder Baustein ist eine Funktion `(options, kit)` und liefert `{ object, update(dt, time, camera) }`.
 * `kit` enthält `shared`, `atmosphere`, `sound` und `place` (das, was `build` des Orts zurückgibt).
 */
export const LIFE = {
  'cafe-guests': createCafeGuests,
  painter: createPainter,
  dance: createDance,
  pyre: createPyre,
  'carry-race': createCarryRace,
  'raft-band': createRaftBand,
  baker: createBaker,
  'mulled-wine': createMulledWine,
  'dog-walker': createDogWalker,
  'pipe-smoker': createPipeSmoker,
  laundry: createLaundry,
  'cat-burglar': createCatBurglar,
  sweeps: createSweeps,
  'balloon-fleet': createBalloonFleet,
  anglers: createAnglers,
  bells: createBells,
  birdfeeder: createBirdfeeder,
  birds: createBirds,
  busker: createBusker,
  carriage: createCarriage,
  cat: createCatWalk,
  butterflies: createButterflies,
  cows: createCows,
  hikers: createHikers,
  paragliders: createParagliders,
  dashers: createDashers,
  dogs: createDogs,
  families: createFamilies,
  falling: createFalling,
  fireflies: createFireflies,
  campfires: createCampfires,
  insects: createInsects,
  'lantern-parade': createLanternParade,
  'leaf-gust': createLeafGust,
  motes: createMotes,
  crowd: createCrowd,
  moths: createMoths,
  bubbles: createBubbles,
  'fish-schools': createFishSchools,
  gliders: createGliders,
  jellyfish: createJellyfish,
  fish: createFish,
  flamenco: createTablao,
  'flying-santa': createFlyingSanta,
  groomer: createGroomerRound,
  'husky-sled': createHuskySled,
  'kite-children': createKiteChildren,
  kitesurfers: createKitesurfers,
  lightning: createLightning,
  fireworks: createFireworks,
  mouse: createMouseRun,
  'net-keeper': createNetKeeper,
  onlookers: createOnlookers,
  'passers-by': createPassersBy,
  'pigeon-feeding': createPigeonFeeding,
  piper: createPiper,
  latecomers: createLatecomers,
  'tour-group': createTourGroup,
  'torch-procession': createTorchProcession,
  'reindeer-feeding': createReindeerFeeding,
  rowers: createRowers,
  sails: createSails,
  seals: createSealColony,
  shoppers: createShoppers,
  skiers: createSkiers,
  'snowman-builders': createSnowmanBuilders,
  'stone-thrower': createStoneThrower,
  bathers: createBathers,
  'bridge-jumpers': createBridgeJumpers,
  vespas: createVespas,
  visitors: createVisitors,
  waiter: createWaiter,
  // Je Ort eine kleine Verrücktheit, siehe `quirk` in den Ortsdateien
  'ball-artist': createBallArtist,
  bathtub: createBathtubBoat,
  'chariot-taxi': createChariotTaxi,
  'giant-duck': createGiantDuck,
  'organ-bubbles': createOrganBubbles,
  'cow-glider': createCowGlider,
  flamingos: createFlamingos,
  'living-statue': createLivingStatue,
  'octopus-rider': createOctopusRider,
  periscope: createPeriscopeWatch,
  penguins: createPenguins,
  'phone-boat': createPhoneBoat,
  'umbrella-flight': createUmbrellaFlight,
  'bed-boat': createBedBoat,
  giraffe: createGiraffeWatch,
  'ice-bear': createIceBearShow,
  saucer: createSaucerVisit,
  'jet-waiter': createJetWaiter,
  'lion-salon': createLionSalon,
  'zeus-cloud': createZeusCloud,
  'water-ballet': createWaterBallet,
  'cheese-roller': createCheeseRoller,
  'vacuum-witch': createVacuumWitch,
  'sneaky-tree': createSneakyTree,
  'bull-boat': createBullBoat,
  'handcar-chase': createHandcarChase,
  vampire: createVampire,
  'passing-train': createPassingTrain,
  'monk-angler': createMonkAngler,
  'cloud-whale': createCloudWhale,
};

export const createLife = ({ asset, ...options }, kit) => {
  if (!LIFE[asset]) throw new Error(`Unbekannter Baustein: ${asset}`);
  return LIFE[asset](options, kit);
};
