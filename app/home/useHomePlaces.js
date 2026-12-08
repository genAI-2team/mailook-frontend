"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { getMyPlaces } from "@/api/placeEditor";
import api from "@/api/client";

export default function useHomePlaces(todayPlaceIds, revision, dateTime) {
  const { user } = useAuth();
  const [result, setResult] = useState({ places: [], recommendation: null, error: false });

  useEffect(() => {
    if (!user?.userId) return;
    const controller = new AbortController();
    Promise.allSettled([
      getMyPlaces({ userId: user.userId, signal: controller.signal }),
      api.get("/home/recommendation", { baseURL: "", signal: controller.signal }),
    ]).then(([places, recommendation]) => {
      if (controller.signal.aborted) return;
      setResult({
        places: places.status === "fulfilled" ? places.value : [],
        recommendation: recommendation.status === "fulfilled" ? recommendation.value : null,
        error: places.status === "rejected",
      });
    });
    return () => controller.abort();
  }, [user?.userId, revision, dateTime]);

  const home = result.places.find((place) => place.placeType === "HOME");
  const destinations = result.places.filter((place) => place.placeType === "ACTIVITY");
  const savedIds = result.recommendation?.weathers?.map((weather) => weather.placeId) || [];
  const savedDestinations = destinations.filter((place) => savedIds.includes(place.placeId));
  const routeDestinations = (todayPlaceIds?.length
    ? destinations.filter((place) => todayPlaceIds.includes(place.placeId))
    : savedDestinations.length ? savedDestinations : destinations)
    .sort((a,b) => (a.arriveTime || "99").localeCompare(b.arriveTime || "99"));
  return { home, destinations: routeDestinations, error: result.error };
}
