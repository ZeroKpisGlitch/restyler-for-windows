import livelyIcon from "./media/lively-icon.png";
import livelyShot from "./media/lively-screenshot.jpg";
import translucentIcon from "./media/translucenttb-icon.png";
import windhawkIcon from "./media/windhawk-icon.png";
import windhawkShot from "./media/windhawk-screenshot.png";

interface Media {
  icon: string;
  screenshot?: { src: string; alt: string; credit: string };
}

/**
 * Official artwork, by app ID. CREDITS.md says where each file came from and on what terms.
 * Leave an app out if its developer doesn't allow this: it gets our own symbol and drawing from Art.tsx instead.
 */
export const MEDIA: Record<string, Media | undefined> = {
  windhawk: {
    icon: windhawkIcon,
    screenshot: { src: windhawkShot, alt: "Windhawk's window, listing installed and featured mods", credit: "Ramen Software, GPL-3.0" },
  },
  translucenttb: { icon: translucentIcon },
  lively: {
    icon: livelyIcon,
    screenshot: { src: livelyShot, alt: "A desktop with a colourful moving fluid as its wallpaper", credit: "Lively Wallpaper, GPL-3.0" },
  },
};