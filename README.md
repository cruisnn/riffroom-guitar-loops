# Riffroom

[Find a loop](https://cruisnn.github.io/riffroom-guitar-loops/#find) · [Cruise’s riffs](https://cruisnn.github.io/riffroom-guitar-loops/#cruise) · [Try Travel Light](https://cruisnn.github.io/riffroom-guitar-loops/#try) · [Tomo and Lemmo jam from 1:00](https://cruisnn.github.io/riffroom-guitar-loops/#jam)

Practise guitar with looping playback, chord names, editable tablature and optional microphone feedback. Record the rhythm first. To add bass, play the indicated guitar frets with your pedal set one octave down. Switch the effect off to play a lead. Select **Mute my part** to rehearse over the other instruments.

**Build from chords** takes up to eight bars. Try **Change key** for easier fingerings. **Export → Copy playable link** shares the pedal arrangement as notes and timing. Anyone with the link can hear it. Original media, filenames and microphone takes stay out of that link.

## How a song becomes a loop

The browser analyses local files with Basic Pitch. It can also open a direct media URL if the host allows browser access. Saved examples work without a server. **My riffs** lives in the current browser profile. Moving between sites or devices creates a separate library.

For other public YouTube videos the optional cloud service submits the video ID to [Magic Chords](https://magic-chords.dev/api) and requests a display title from YouTube. It discards the playlist and tracking parameters. Only timings, chords, supported detected notes and the title come back to the player. Results are kept in memory for up to an hour. The music service has its own [privacy policy](https://magic-chords.dev/privacy). Use public music you have permission to analyse for personal, non-commercial practice.

The guitar audio is synthesized. Where there is no detected bass, Riffroom plays the chord roots. A song may have no reliable lead. Listen across the join and adjust your section before saving. You can also import a Magic Chords JSON export with song duration and timed chord segments.

## Optional cloud service

[Deploy the analyser and player to Render](https://render.com/deploy?repo=https://github.com/cruisnn/riffroom-guitar-loops) using the free, single-instance Blueprint. Open the resulting service URL. The browser loads the large static bundle directly from GitHub Pages and checks its integrity. No OpenAI account, AI tokens, API keys or home server are used by this app.

Use a workspace with no payment method to avoid overage bills. [Render’s free service](https://render.com/docs/free) sleeps when idle, so the first request can take longer. The service accepts only a video ID. Each running instance permits two jobs at once, at most two new jobs per visitor address in ten minutes and eight total in an hour. Cache entries and counters reset if the instance restarts. Limits can reduce abuse but cannot prevent someone exhausting the free allowance. The host and music provider can impose additional limits.

## Credits

The two study excerpts are credited to Michael Lemmo and Guthrie Govan in the player. [Travel Light by Jason Shaw, Audionautix](https://www.youtube.com/watch?v=XvNJb6zUa9Q) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Riffroom uses a simplified guitar arrangement with estimated timing. Third-party software and font licences are available in the player.
