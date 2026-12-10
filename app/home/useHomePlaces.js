"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { getMyPlaces } from "@/api/placeEditor";
import api from "@/api/client";

// Date.getDay() 순서(일요일 0). 장소 요일 값과 같은 표기.
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export default function useHomePlaces(todayPlaceIds, revision, dateTime) {
  const { user } = useAuth();
  const [result, setResult] = useState({ places: [], recommendation: null, error: false, loaded: false });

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
        error: places.status === "rejected", loaded: true
      });
    });
    return () => controller.abort();
  }, [user?.userId, revision, dateTime]);

  const home = result.places.find((place) => place.placeType === "HOME");
  const destinations = result.places.filter((place) => place.placeType === "ACTIVITY");
  const savedIds = result.recommendation?.weathers?.map((weather) => weather.placeId) || [];
  const savedDestinations = destinations.filter((place) => savedIds.includes(place.placeId));
  // 직접 고른 동선도, 저장된 추천 동선도 없으면 그날 요일에 가는 장소만 쓴다.
  // 전에는 등록한 활동 장소 전부를 넘겨서, 백엔드가 '고른 장소'로 보고 요일과 상관없이 동선에 넣었다(예: 주말만 가는 곳이 목요일에 뜸).
  const weekday = WEEKDAYS[new Date(`${String(dateTime).slice(0, 10)}T00:00:00`).getDay()];
  const dayDestinations = destinations.filter((place) => (place.days || []).includes(weekday));
  const routeDestinations = (todayPlaceIds?.length
    ? destinations.filter((place) => todayPlaceIds.includes(place.placeId))
    : savedDestinations.length ? savedDestinations : dayDestinations)
    .sort((a,b) => (a.arriveTime || "99").localeCompare(b.arriveTime || "99"));
  return { home, destinations: routeDestinations, error: result.error, loaded: result.loaded };
}
