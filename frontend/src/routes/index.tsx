import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RideIntro } from "@/components/RideIntro";
import { useAuth } from "@/contexts/AuthContext";

export const Route = createFileRoute("/")({ component: HomePage });

function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const book = (withMotion: boolean) => {
    void navigate({
      to: user ? "/book" : "/auth",
      viewTransition: withMotion ? { types: ["ride-departure"] } : false,
    });
  };

  return (
    <main>
      <RideIntro onBook={book} />
    </main>
  );
}
