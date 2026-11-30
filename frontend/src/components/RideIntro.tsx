import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { InteractiveRain } from "./InteractiveRain";
import poster from "@/assets/ride-intro.webp";
import pullAway from "@/assets/ride-departure.mp4";

type RideIntroProps = {
  onBook: (withMotion: boolean) => void;
};

const departureDuration = 1600;

export function RideIntro({ onBook }: RideIntroProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const departureRef = useRef<number>(undefined);
  const [departing, setDeparting] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => () => window.clearTimeout(departureRef.current), []);

  const book = () => {
    if (departureRef.current !== undefined) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      onBook(false);
      return;
    }

    setDeparting(true);
    void videoRef.current?.play().catch(() => {
      // The light sweep still leads into booking if playback is unavailable.
    });
    departureRef.current = window.setTimeout(() => onBook(true), departureDuration);
  };

  return (
    <section className="ride-intro" data-departing={departing} aria-labelledby="ride-intro-title">
      <img className="ride-intro__scene ride-intro__poster" src={poster} alt="" fetchPriority="high" />
      <video
        ref={videoRef}
        className="ride-intro__scene ride-intro__video"
        data-playing={playing}
        src={pullAway}
        poster={poster}
        preload="auto"
        muted
        playsInline
        aria-hidden="true"
        onPlaying={() => setPlaying(true)}
      />
      <div className="ride-intro__shade" aria-hidden="true" />
      <InteractiveRain />
      <div className="ride-intro__content">
        <h1 id="ride-intro-title" className="ride-intro__title">
          <span className="ride-intro__line"><span>Your ride.</span></span>
          <span className="ride-intro__line ride-intro__line--gold"><span>Your city.</span></span>
        </h1>
        <p className="ride-intro__description">See your fare up front and follow your driver on the map.</p>
        <button
          className="ride-intro__book"
          type="button"
          disabled={departing}
          aria-busy={departing}
          onClick={book}
        >
          Book a ride <ArrowUpRight aria-hidden="true" size={18} strokeWidth={2.25} />
        </button>
      </div>
      <div className="ride-intro__wipe" aria-hidden="true" />
    </section>
  );
}
