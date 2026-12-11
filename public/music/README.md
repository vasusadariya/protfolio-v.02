# music

Put short mp3 previews here and add them to `TRACKS` in `content/site.ts`:

```ts
{ title: 'song name', artist: 'artist', src: '/music/song.mp3', link: 'https://open.spotify.com/track/…' }
```

Only use audio you have the rights to host. Without files, the two built-in
synth tracks (generated live with the Web Audio API) keep the player working.
