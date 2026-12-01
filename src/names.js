// Object3D names shared by city, traffic, models, walk and stars3d. Buildings are named `place:<id>`
// and looked up through city.buildings / userData.placeId (ADR-0001), so no Place id clashes with these.
export const STAR = 'star'; // ⭐ marker child of a building (stars3d)
export const SIGN = 'sign'; // name sign child of a building (city)
export const TREES = 'trees'; // instanced tree crowns
export const TREE_TRUNKS = 'tree-trunks';
export const BUS = 'bus'; // userData.variant: 'school' | 'city'
export const CAR = 'car';
export const PERSON = 'person';
export const FOUNTAIN = 'fountain';
export const POND = 'pond';
export const PLAYER = 'player';
