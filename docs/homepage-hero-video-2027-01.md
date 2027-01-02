# Homepage hero video, January 2027

Checked 2027-01-02.

## What was searched

Free commercial sources checked for drone or aerial video of Wrightsville Beach, Carolina Beach, Masonboro, Johnnie Mercer's Pier, or the Wilmington riverfront:

- Pexels video search and license page, https://www.pexels.com/license/
- Pixabay video search and Content License, https://pixabay.com/service/license-summary/
- Wikimedia Commons categories for Wrightsville Beach, videos from North Carolina, and drone videos from North Carolina

No free-license video was found that the source itself identifies as Wrightsville Beach, Carolina Beach, Masonboro, or Johnnie Mercer's Pier. A Pexels drone clip of Oak Island, North Carolina shows hurricane debris, so it was not used. Paid stock pages were not used.

## Clip used

- Title on the source page: Outer Banks Coastal Aerial Video
- Author: Trek_Jason
- Source: https://pixabay.com/videos/aerial-view-drone-coastline-beach-184011/
- License: Pixabay Content License, https://pixabay.com/service/license-summary/
- Source file: 3840x2160, about 17 seconds, aerial view of a barrier island with Atlantic surf, beach cottages, and the sound
- Place label: Outer Banks, as named by the source page. The homepage does not call this footage Wrightsville Beach, Masonboro, or Johnnie Mercer's Pier.

Pixabay Content License, as published on the license summary: free to use, commercial use allowed, attribution not required, modification allowed. Not allowed: selling unaltered copies, using the clip as a trademark, or using it in a misleading way.

## Files in the repo

- `/media/hero/atlantic-aerial-1080.webm` and `.mp4`
- `/media/hero/atlantic-aerial-720.webm` and `.mp4`
- Poster frames: `/img/hero/atlantic-aerial-poster-1920.webp`, `/img/hero/atlantic-aerial-poster-780.webp`
- Social image: `/img/hero/atlantic-aerial-og-1200.jpg`

The same 12 second loop is used at both breakpoints. Mobile crops the landscape frame so the surf line and cottages stay in view. The poster is the LCP image and is preloaded. The video starts after the poster decodes. `prefers-reduced-motion` and Save-Data keep the poster only.
