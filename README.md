# Pankhuri & Shubham · Vanya turns one

A scrolling invitation for two celebrations on **Saturday, 23 January 2027**: the engagement of Pankhuri and Shubham, and the first birthday of Vanya Verma.

As the guest scrolls, the bride's hand (henna, red and gold bangles) and the groom's hand (ivory sherwani sleeve, red thread) slide in from each side and meet over a ring. Further down they rise and come together over Vanya's photo as a blessing, with marigold petals falling.

## Files

- `index.html`: the page.
- `styles.css`: colours, fonts and layout.
- `app.js`: fills in the text, draws the garland and petals, moves the hands as you scroll, runs the countdown.
- `invitation-data.js`: **the only file you need to edit.**

## Adding the two photos

1. Put one photo of Pankhuri and Shubham and one of Vanya in the `photos` folder.
2. In `invitation-data.js`, set `photo` under `engagement` and under `birthday`, for example `"./photos/pankhuri-shubham.jpg"`.
3. Portrait (tall) photos fit the arch frame best. Leave the field as `""` to keep the drawn frame.

## Venue and details

The venue (The Grand Empire, Patna) is set under `venue` in `invitation-data.js`: name, city, address and the Google Maps link behind the "Get directions" button. Fill in `details` when ready; while it is empty the page says "Will be shared soon".

## Test

`npm test` opens the page in headless Chrome and checks the names, the date, that no times are shown, and that the hands move.

The previous version of the site is kept in `.backup-before-redesign/`.
