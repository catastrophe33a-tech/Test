# Instagram: file, caption and upload

Read on 24 December 2026 for an earlier reel. Rules change, so open the linked page again when a point decides something.

## File

| Setting | Value |
|---|---|
| Picture | 9:16. 1080x1920 at least; 1440x2560 when the pictures are sharp enough |
| Rate | 30 a second, or 60 if everything was made for 60 |
| Video | H.264 High, yuv420p, BT.709, closed groups of at most 2 seconds |
| Limit | Never more than 25 Mbit in any second, and 300 MB in all |
| Sound | AAC, 48 kHz, stereo |
| Container | MP4 with the index in front (`-movflags +faststart`), no edit list |

From [Meta's file rules](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media). A starting point for ffmpeg:

```sh
ffmpeg -i picture.mp4 -i sound.wav -map 0:v -map 1:a -vf format=yuv420p \
  -c:v libx264 -profile:v high -preset medium -crf 17 -maxrate 17M -bufsize 7M -g 60 -bf 0 -flags +cgop \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -use_editlist 0 -movflags +faststart final.mp4
```

- HyperFrames writes BT.601 colours and labels them BT.709, which shifts every shade. `collage-dhiqar-2/FACTS.md` (on the reels branch until it is merged) has the filter that corrects it.
- Moving grain makes the file about four times larger, and Instagram's own compression then blurs it. Use a still grain or none.

## What limits reach

- Burning or exploding vehicles are shown to adults only ([rule](https://transparency.meta.com/policies/community-standards/violent-graphic-content/)). Show the event another way.
- News about armed groups is allowed when it is clearly reporting ([rule](https://transparency.meta.com/policies/community-standards/dangerous-individuals-organizations/)). Name the speaker, stay neutral, and put the sources in the caption.
- A reel mostly covered by words, muted, blurry or carrying another app's logo is shown less ([rule](https://help.instagram.com/1525585517644948)).
- Follow the rules. Do not dodge them with altered spellings or hidden text. Nobody can promise Explore, so say that.

## Caption

One neutral sentence on what happened and when, the sources by name, the credit each photo licence asks for, then five hashtags at most. Give it as plain text, ready to copy.

## Upload steps to give the owner

1. Save the file to the phone. Through WhatsApp, send it as **Document**, because a video sent as a video is shrunk.
2. In Instagram: profile, menu, **Media quality**, then switch on **Upload at highest quality**.
3. New **Reel**, choose the video, no filter and no trimming.
4. Paste the caption and choose the cover.
5. Switch on **Add AI label** if any realistic picture was made or changed with AI. When in doubt, on is the safe choice ([rule](https://help.instagram.com/761121959519495/)).

The owner publishes. Never post for them.
