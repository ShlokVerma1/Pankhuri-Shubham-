/**
 * INVITATION CONTENT — edit the text inside the quotes only.
 *
 * Photos: put one picture for each celebration in the `photos` folder
 * (next to index.html) and write its path below, for example
 *   photo: "./photos/pankhuri-shubham.jpg"
 * Leave a field as "" and the page shows a drawn frame instead.
 *
 * Venue: name, city, address and a Google Maps link (the button opens it).
 * Details: fill in when ready. While empty, the page says "Will be shared soon".
 */

window.INVITATION_DATA = {
  date: "Saturday, 23 January 2027",
  // Used for the countdown. Year, month (1-12), day.
  countdownTo: { year: 2027, month: 1, day: 23 },

  engagement: {
    bride: "Pankhuri",
    groom: "Shubham",
    groomFullName: "Shubham Shay",
    photo: "./photos/pankhuri-shubham.jpg",
    photoAlt: "Illustration of Pankhuri and Shubham holding a bouquet in a flower meadow",
    // Which part of the photo stays in view inside the arch: "left-right top-bottom".
    // With photoZoom, the second number moves the picture up by that much instead.
    photoFocus: "50% 30%"
  },

  birthday: {
    name: "Vanya",
    fullName: "Vanya Verma",
    photo: "./photos/vanya.jpg",
    photoAlt: "Illustration of Vanya laughing in a red bandhani outfit",
    // Zoomed in so her face sits just under the blessing hands.
    photoZoom: 1.5,
    photoFocus: "50% 25%"
  },

  venue: {
    name: "The Grand Empire",
    city: "Patna",
    address: "Bailey Rd, opp. pillar no 65, near IGIMS Hospital, Raja Bazar, Sheikhpura, Patna, Bihar 800014",
    mapUrl: "https://www.google.com/maps/place/THE+GRAND+EMPIRE/@25.6048136,85.0879607,17z/data=!3m1!4b1!4m9!3m8!1s0x39ed57eb53031cef:0xb5463151b823e3ce!5m2!4m1!1i2!8m2!3d25.6048136!4d85.0879607!16s%2Fg%2F11gbxbm1x4"
  },

  // Fill in later. Empty means "Will be shared soon".
  details: "",

  hosts: "With love, the Verma family"
};
