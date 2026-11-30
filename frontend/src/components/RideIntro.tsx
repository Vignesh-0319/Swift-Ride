import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { InteractiveRain } from "./InteractiveRain";
import poster from "@/assets/ride-intro.webp";
import pullAway from "@/assets/ride-departure.mp4";

type RideIntroProps = {
  onBook: (withMotion: boolean) => void;
};

const departureDuration = 1450;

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
      // The shutter still leads into booking if playback is unavailable.
    });
    departureRef.current = window.setTimeout(() => onBook(true), departureDuration);
  };

  return (
    <section
      className="ride-intro"
      data-departing={departing}
      style={{ "--departure-duration": `${departureDuration}ms` } as React.CSSProperties}
      aria-labelledby="ride-intro-title"
    >
      <div className="ride-intro__frame" aria-hidden="true">
        <img className="ride-intro__scene" src={poster} alt="" fetchPriority="high" />
        <video
          ref={videoRef}
          className="ride-intro__scene ride-intro__video"
          data-playing={playing}
          src={pullAway}
          poster={poster}
          preload="metadata"
          muted
          playsInline
          onPlaying={() => setPlaying(true)}
        />
      </div>
      <div className="ride-intro__shade" aria-hidden="true" />
      <InteractiveRain />
      <div className="ride-intro__content">
        <h1 id="ride-intro-title" className="ride-intro__title" aria-label="Your ride. Your city.">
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
          Book a ride
          <span className="ride-intro__book-icon" aria-hidden="true">
            <ArrowRight size={18} strokeWidth={2} />
          </span>
        </button>
      </div>
      <div className="ride-intro__shutter" aria-hidden="true" />
    </section>
  );
}
