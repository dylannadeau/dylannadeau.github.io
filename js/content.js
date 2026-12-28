// Lists that change often. Anything left empty stays off the page.
window.SITE = {
  // Up to three places each, best first: { name: '', note: '' } (note is optional)
  places: {
    Eat: [{ name: 'Sarma' }, { name: 'Toro' }, { name: 'Tonino' }],
    Coffee: [{ name: 'Greystone' }, { name: 'Cannonball' }, { name: 'Sofra' }],
    Drink: [{ name: 'OFFSUIT' }, { name: 'Hecate' }, { name: 'Mr. Dooley’s' }],
  },

  // Up to five: { title: '', author: '', cover: '' } (author is optional)
  books: [
    { title: 'Amusing Ourselves to Death', author: 'Neil Postman', cover: 'images/pastel.webp', pale: true },
    { title: 'Cloud Cuckoo Land', author: 'Anthony Doerr', cover: 'images/clouds.webp' },
    { title: 'East of Eden', author: 'John Steinbeck', cover: 'images/grasses.webp' },
    { title: 'Light Bringer', author: 'Pierce Brown', cover: 'images/sundown.webp' },
    { title: 'The Will of the Many', author: 'James Islington', cover: 'images/swell.webp' },
  ],

  // The rarest bird seen lately.
  bird: { name: 'Red Crossbill', photo: 'images/crossbill.webp', alt: 'A male Red Crossbill on a spruce branch' },
};
