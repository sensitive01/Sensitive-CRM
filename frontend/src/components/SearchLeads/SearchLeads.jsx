import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import gmbCategories from "../../components/GmbCategoriesData";

const DEFAULT_LAT = 12.9716;
const DEFAULT_LNG = 77.5946;

const pinIcon = L.divIcon({
  className: "",
  html: `<div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-100%);">
    <svg viewBox="0 0 24 24" width="28" height="28" fill="#2563eb" stroke="#ffffff" stroke-width="2">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/>
    </svg>
  </div>`,
  iconSize: [0, 0],
  iconAnchor: [0, 0],
});

function SearchLeads() {
  const [searchData, setSearchData] = useState({
    type: "",
    latitude: "",
    longitude: "",
    radius: 10,
  });
  const [categories, setCategories] = useState([]);
  const [searchedCategories, setSearchedCategories] = useState([]);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("ALL");
  const [mapQuery, setMapQuery] = useState("");
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [results, setResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const navigate = useNavigate();
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [placeDetails, setPlaceDetails] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);

  const addCategory = (raw) => {
    const val = String(raw || "").trim();
    if (!val) return;
    setCategories((prev) => {
      if (prev.some((c) => c.toLowerCase() === val.toLowerCase())) return prev;
      return [...prev, val];
    });
    setSearchData((prev) => ({ ...prev, type: "" }));
    setSuggestions([]);
  };

  const removeCategory = (cat) => {
    setCategories((prev) => prev.filter((c) => c !== cat));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setSearchData((prev) => ({ ...prev, [name]: value }));

    if (name === "type") {
      const filtered = gmbCategories
        .filter((category) =>
          category.toLowerCase().includes(value.toLowerCase()),
        )
        .sort();
      setSuggestions(value ? filtered.slice(0, 10) : []);
    }
  };

  const handleSelectSuggestion = (item) => {
    addCategory(item);
  };

  useEffect(() => {
    if (showResults || loading || !mapContainerRef.current) return;

    const parsedLat = parseFloat(searchData.latitude);
    const parsedLng = parseFloat(searchData.longitude);
    const hasCoords = !Number.isNaN(parsedLat) && !Number.isNaN(parsedLng);
    const startLat = hasCoords ? parsedLat : DEFAULT_LAT;
    const startLng = hasCoords ? parsedLng : DEFAULT_LNG;

    const map = L.map(mapContainerRef.current).setView(
      [startLat, startLng],
      hasCoords ? 13 : 11,
    );
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([startLat, startLng], {
      draggable: true,
      icon: pinIcon,
    }).addTo(map);

    const circle = L.circle([startLat, startLng], {
      radius: Number(searchData.radius || 10) * 1000,
      color: "#2563eb",
      fillColor: "#3b82f6",
      fillOpacity: 0.12,
      weight: 1.5,
    }).addTo(map);

    const updateCoords = (latlng) => {
      const lat = latlng.lat.toFixed(6);
      const lng = latlng.lng.toFixed(6);
      marker.setLatLng(latlng);
      circle.setLatLng(latlng);
      setSearchData((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lng,
      }));
    };

    map.on("click", (e) => updateCoords(e.latlng));
    marker.on("dragend", () => updateCoords(marker.getLatLng()));

    mapInstanceRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, [showResults, loading]);

  useEffect(() => {
    if (!mapInstanceRef.current || !markerRef.current || !circleRef.current) return;
    const lat = parseFloat(searchData.latitude);
    const lng = parseFloat(searchData.longitude);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      markerRef.current.setLatLng([lat, lng]);
      circleRef.current.setLatLng([lat, lng]);
      mapInstanceRef.current.panTo([lat, lng]);
    }
    circleRef.current.setRadius(Number(searchData.radius || 10) * 1000);
  }, [searchData.latitude, searchData.longitude, searchData.radius]);

  const handleSearchMapPlace = async () => {
    const q = mapQuery.trim();
    if (!q) return;
    try {
      setSearchingPlace(true);
      setError(null);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
      );
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const lat = parseFloat(data[0].lat).toFixed(6);
        const lng = parseFloat(data[0].lon).toFixed(6);
        setSearchData((prev) => ({ ...prev, latitude: lat, longitude: lng }));
        if (mapInstanceRef.current) {
          mapInstanceRef.current.setView([parseFloat(lat), parseFloat(lng)], 13);
        }
      } else {
        setError(`Could not find location "${q}" on map.`);
      }
    } catch (err) {
      console.error("Map place search failed:", err);
      setError("Failed to search location on map.");
    } finally {
      setSearchingPlace(false);
    }
  };

  const handleFetchLocation = () => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude.toFixed(6);
          const lng = position.coords.longitude.toFixed(6);
          setSearchData((prev) => ({
            ...prev,
            latitude: lat,
            longitude: lng,
          }));
          setLoading(false);
        },
        (error) => {
          console.error("Error fetching location:", error);
          setError(
            "Failed to fetch your location. Please check your permissions.",
          );
          setLoading(false);
        },
      );
    } else {
      setError("Geolocation is not supported by this browser.");
    }
  };

  const fetchPlacesData = async (activeCategories) => {
    try {
      setLoading(true);
      setError(null);

      const { latitude, longitude, radius } = searchData;
      const responses = await Promise.all(
        activeCategories.map(async (cat) => {
          const encodedType = encodeURIComponent(
            cat.replace(/\s+/g, "_").toLowerCase(),
          );
          const apiUrl = `${import.meta.env.VITE_BASE_URL}/api/places?latitude=${latitude}&longitude=${longitude}&radius=${radius}&type=${encodedType}`;
          const res = await fetch(apiUrl);
          const data = await res.json();
          return { cat, data };
        }),
      );

      const mergedById = new Map();
      let hasOk = false;
      let lastErrorStatus = null;

      for (const { cat, data } of responses) {
        if (data.status === "OK") {
          hasOk = true;
          for (const place of data.results || []) {
            const existing = mergedById.get(place.place_id);
            if (existing) {
              if (!existing._matchedCategories.includes(cat)) {
                existing._matchedCategories.push(cat);
              }
            } else {
              mergedById.set(place.place_id, {
                ...place,
                _matchedCategories: [cat],
              });
            }
          }
        } else if (data.status && data.status !== "ZERO_RESULTS") {
          lastErrorStatus = data.status;
        }
      }

      if (hasOk || !lastErrorStatus) {
        setSearchedCategories(activeCategories);
        setSelectedCategoryFilter("ALL");
        setResults(Array.from(mergedById.values()));
        setShowResults(true);
      } else {
        setError(`API Error: ${lastErrorStatus}`);
      }

      setLoading(false);
    } catch (err) {
      console.error("Error fetching places:", err);
      setError(
        "Failed to fetch data from API. Please check console for details.",
      );
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!searchData.latitude || !searchData.longitude) {
      setError("Please pick a location on the map, fetch your location, or enter latitude and longitude.");
      return;
    }

    const activeCategories = [...categories];
    const pending = searchData.type.trim();
    if (
      pending &&
      !activeCategories.some((c) => c.toLowerCase() === pending.toLowerCase())
    ) {
      activeCategories.push(pending);
    }

    if (activeCategories.length === 0) {
      setError("Please add at least one search category.");
      return;
    }

    fetchPlacesData(activeCategories);
  };

  const handleNewSearch = () => {
    setShowResults(false);
    setError(null);
    setResults([]);
  };
  const handleViewPlace = async (place) => {
    try {
      setSelectedPlace(place);
      setLoadingDetails(true);
      setShowPopup(true);
      const response = await fetch(
        `${import.meta.env.VITE_BASE_URL}/api/place-details/${place.place_id}`,
      );
      console.log(response);
      const data = await response.json();

      if (data && data.result) {
        setPlaceDetails(data.result);
      } else {
        setError("Failed to fetch place details");
      }
    } catch (err) {
      console.error("Error fetching place details:", err);
      setError("Error loading place details");
    } finally {
      setLoadingDetails(false);
    }
  };
  const closePopup = () => {
    setShowPopup(false);
    setPlaceDetails(null);
    setSelectedPlace(null);
  };

  const formatType = (types) => {
    if (!types || types.length === 0) return "N/A";
    return types[0]
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  if (loading) {
    return (
      <div className="container mx-auto p-8 mt-20 text-center">
        <p className="text-xl">Loading...</p>
        <div className="mt-4 w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 mt-12">
      {!showResults ? (
        <>
          <h2 className="text-2xl sm:text-4xl font-bold mb-6 text-center mt-20 sm:mt-24">
            Location Search
          </h2>
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 p-4 sm:p-6 rounded-lg bg-gray-50 shadow-lg border border-gray-300"
          >
            {error && (
              <div className="col-span-full text-red-600 bg-red-50 p-3 rounded-lg">
                {error}
              </div>
            )}

            <div className="relative flex flex-col col-span-full">
              <label className="block text-sm font-medium pb-2">
                Search Categories (add one or more):
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  name="type"
                  value={searchData.type}
                  onChange={handleChange}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCategory(searchData.type);
                    }
                  }}
                  placeholder="e.g. restaurant, hospital, atm"
                  className="border border-gray-300 p-3 rounded-lg flex-1 min-w-0"
                  required={categories.length === 0}
                />
                <button
                  type="button"
                  onClick={() => addCategory(searchData.type)}
                  className="bg-slate-700 hover:bg-slate-800 text-white font-medium px-4 py-3 rounded-lg whitespace-nowrap"
                >
                  + Add
                </button>
              </div>
              {suggestions.length > 0 && (
                <ul className="absolute z-[1000] mt-1 max-h-48 overflow-y-auto bg-white border border-gray-300 rounded-lg shadow-md w-full top-20">
                  {suggestions.map((item, index) => (
                    <li
                      key={index}
                      onClick={() => handleSelectSuggestion(item)}
                      className="p-2 hover:bg-blue-100 cursor-pointer"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              {categories.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {categories.map((cat) => (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1.5 bg-blue-100 text-blue-800 text-xs sm:text-sm font-medium px-3 py-1 rounded-full"
                    >
                      {cat}
                      <button
                        type="button"
                        onClick={() => removeCategory(cat)}
                        className="text-blue-600 hover:text-blue-900 font-bold leading-none"
                        aria-label={`Remove ${cat}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col min-w-0">
              <label className="block text-sm font-medium pb-2">
                Latitude:
              </label>
              <input
                type="text"
                name="latitude"
                value={searchData.latitude}
                onChange={handleChange}
                placeholder="e.g. 12.909694"
                className="border border-gray-300 p-3 rounded-lg w-full"
                required
              />
            </div>

            <div className="flex flex-col min-w-0">
              <label className="block text-sm font-medium pb-2">
                Longitude:
              </label>
              <input
                type="text"
                name="longitude"
                value={searchData.longitude}
                onChange={handleChange}
                placeholder="e.g. 77.573394"
                className="border border-gray-300 p-3 rounded-lg w-full"
                required
              />
            </div>

            <div className="flex items-end col-span-full md:col-span-1">
              <button
                type="button"
                onClick={handleFetchLocation}
                className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-3 px-6 rounded-lg transition-colors w-full whitespace-nowrap"
              >
                Fetch My Location
              </button>
            </div>

            <div className="col-span-full flex flex-col gap-2">
              <label className="block text-sm font-medium">
                Or Choose Location on Map (click or drag pin):
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={mapQuery}
                  onChange={(e) => setMapQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearchMapPlace();
                    }
                  }}
                  placeholder="Search city, area, or landmark on map..."
                  className="border border-gray-300 p-2.5 rounded-lg flex-1 min-w-0 text-sm bg-white"
                />
                <button
                  type="button"
                  onClick={handleSearchMapPlace}
                  disabled={searchingPlace}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2.5 rounded-lg whitespace-nowrap disabled:opacity-60"
                >
                  {searchingPlace ? "Finding..." : "Find on Map"}
                </button>
              </div>
              <div
                ref={mapContainerRef}
                className="w-full h-64 sm:h-80 rounded-lg border border-gray-300 z-0"
              />
            </div>

            <div className="col-span-full flex flex-col">
              <label className="block text-sm font-medium pb-2">
                Radius: {searchData.radius} km
              </label>
              <div className="w-full bg-gray-200 rounded-full h-2.5 mb-4">
                <div
                  className="bg-blue-600 h-2.5 rounded-full"
                  style={{ width: `${(searchData.radius / 100) * 100}%` }}
                ></div>
              </div>
              <input
                type="range"
                name="radius"
                min="1"
                max="100"
                value={searchData.radius}
                onChange={handleChange}
                className="w-full"
              />
            </div>

            <div className="col-span-full text-center">
              <button
                type="submit"
                className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-8 rounded-lg shadow-lg transition-colors"
              >
                Search
              </button>
            </div>
          </form>
        </>
      ) : (
        <div className="pt-12 sm:pt-16">
          <div className="flex flex-wrap gap-3 justify-between items-center mb-6 sm:mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold">Search Results</h2>
            <div className="flex flex-wrap items-center gap-2.5">
              {searchedCategories.length > 1 && (
                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white text-gray-700 font-medium"
                  aria-label="Filter results by category"
                >
                  <option value="ALL">
                    All Categories ({results.length})
                  </option>
                  {searchedCategories.map((cat) => {
                    const count = results.filter((r) =>
                      r._matchedCategories?.includes(cat),
                    ).length;
                    return (
                      <option key={cat} value={cat}>
                        {cat} ({count})
                      </option>
                    );
                  })}
                </select>
              )}
              <button
                onClick={handleNewSearch}
                className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded transition-colors"
              >
                New Search
              </button>
            </div>
          </div>

          {(() => {
            const filteredResults =
              selectedCategoryFilter === "ALL"
                ? results
                : results.filter((r) =>
                    r._matchedCategories?.includes(selectedCategoryFilter),
                  );

            if (filteredResults.length === 0) {
              return (
                <div className="text-center p-8 bg-gray-50 rounded-lg border border-gray-200">
                  <p className="text-xl text-gray-600">
                    No results found. Please try different search criteria.
                  </p>
                </div>
              );
            }

            return (
            <div className="flex flex-col space-y-4">
              {filteredResults.map((place, index) => (
                <div
                  key={place.place_id || index}
                  className="flex flex-col bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200 cursor-pointer border border-gray-200 overflow-hidden"
                  onClick={() => handleViewPlace(place)}
                >
                  <div className="p-5 flex flex-col md:flex-row md:items-center">
                    <div className="flex-grow">
                      <div className="flex justify-between items-start mb-1">
                        <h3 className="text-xl font-medium text-blue-700 hover:underline">
                          {place.name || "N/A"}
                        </h3>
                        {place.rating && (
                          <div className="flex items-center space-x-1 bg-yellow-50 px-2 py-1 rounded text-sm text-yellow-700 font-medium">
                            <span>{place.rating}</span>
                            <span>★</span>
                          </div>
                        )}
                      </div>

                      {place.rating ? (
                        <div className="flex items-center text-sm text-gray-600 mb-2">
                          <span className="text-yellow-500 mr-1">
                            {[...Array(5)].map((_, i) => (
                              <span key={i}>
                                {i < Math.round(place.rating) ? "★" : "☆"}
                              </span>
                            ))}
                          </span>
                          <span>({place.user_ratings_total || 0} reviews)</span>
                        </div>
                      ) : (
                        <div className="text-sm text-gray-500 mb-2">
                          No reviews yet
                        </div>
                      )}

                      <div className="text-gray-700 mb-3 flex items-start">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-5 w-5 mr-1 text-gray-400 mt-0.5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                          />
                        </svg>
                        <span>{place.vicinity || "N/A"}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-md text-xs font-medium uppercase tracking-wider">
                          {formatType(place.types || [])}
                        </span>
                        {place.business_status === "OPERATIONAL" ? (
                          <span className="px-2.5 py-1 bg-green-50 text-green-700 rounded-md text-xs font-medium border border-green-200">
                            Open Now
                          </span>
                        ) : place.business_status ? (
                          <span className="px-2.5 py-1 bg-red-50 text-red-700 rounded-md text-xs font-medium border border-red-200">
                            Closed
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 md:mt-0 md:ml-6 flex-shrink-0 flex items-center justify-end">
                      <button className="flex items-center justify-center space-x-1 text-blue-600 font-medium hover:text-blue-800 transition-colors py-2 px-4 rounded hover:bg-blue-50">
                        <span>View details</span>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4 ml-1"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 5l7 7-7 7"
                          />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            );
          })()}
        </div>
      )}

      {/* Place Details Popup */}
      {showPopup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white p-4 border-b flex justify-between items-center">
              <h3 className="text-xl font-bold">
                {selectedPlace?.name || "Place Details"}
              </h3>
              <button
                onClick={closePopup}
                className="text-gray-500 hover:text-gray-700"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="p-6">
              {loadingDetails ? (
                <div className="flex justify-center items-center h-40">
                  <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : placeDetails ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left Column */}
                  <div>
                    <div className="mb-6">
                      <h4 className="font-bold text-lg mb-2">
                        Basic Information
                      </h4>
                      <p className="text-gray-700">
                        <span className="font-medium">Name:</span>{" "}
                        {placeDetails.name}
                      </p>
                      <p className="text-gray-700">
                        <span className="font-medium">Address:</span>{" "}
                        {placeDetails.formatted_address}
                      </p>
                      {placeDetails.formatted_phone_number && (
                        <p className="text-gray-700">
                          <span className="font-medium">Phone:</span>{" "}
                          {placeDetails.formatted_phone_number}
                        </p>
                      )}
                      {placeDetails.website && (
                        <p className="text-gray-700">
                          <span className="font-medium">Website:</span>{" "}
                          <a
                            href={placeDetails.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline"
                          >
                            {placeDetails.website}
                          </a>
                        </p>
                      )}
                    </div>

                    {placeDetails.opening_hours && (
                      <div className="mb-6">
                        <h4 className="font-bold text-lg mb-2">
                          Opening Hours
                        </h4>
                        <ul className="text-sm">
                          {placeDetails.opening_hours.weekday_text?.map(
                            (day, index) => (
                              <li key={index} className="mb-1">
                                {day}
                              </li>
                            ),
                          )}
                        </ul>
                        <p className="mt-2 text-sm">
                          <span
                            className={`px-2 py-1 rounded ${placeDetails.opening_hours.open_now
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                              }`}
                          >
                            {placeDetails.opening_hours.open_now
                              ? "Open now"
                              : "Closed now"}
                          </span>
                        </p>
                      </div>
                    )}

                    {placeDetails.editorial_summary && (
                      <div className="mb-6">
                        <h4 className="font-bold text-lg mb-2">Summary</h4>
                        <p className="text-gray-700">
                          {placeDetails.editorial_summary.overview}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Right Column */}
                  <div>
                    {placeDetails.photos && placeDetails.photos.length > 0 && (
                      <div className="mb-6">
                        <h4 className="font-bold text-lg mb-2">Photos</h4>
                        <div className="grid grid-cols-2 gap-2 overflow-auto max-h-80">
                          {placeDetails.photos
                            .slice(0, 6)
                            .map((photo, index) => (
                              <div
                                key={index}
                                className="bg-gray-200 h-32 rounded overflow-hidden"
                              >
                                <img
                                  src={photo.photo_reference ? `${import.meta.env.VITE_BASE_URL}/api/places/photo?photoreference=${photo.photo_reference}` : `https://picsum.photos/seed/${encodeURIComponent(placeDetails.name + index)}/400/320`}
                                  alt={`${placeDetails.name} - Photo ${index + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {placeDetails.reviews &&
                      Array.isArray(placeDetails.reviews) &&
                      placeDetails.reviews.length > 0 && (
                        <div>
                          <h4 className="font-bold text-lg mb-2">Reviews</h4>
                          <div className="space-y-4 max-h-80 overflow-y-auto">
                            {placeDetails.reviews.map((review, index) => {
                              // Safety check to ensure review is an object
                              if (!review || typeof review !== "object") {
                                return null;
                              }

                              return (
                                <div key={index} className="border-b pb-4">
                                  <div className="flex items-center mb-2">
                                    <div className="mr-3 h-8 w-8 bg-gray-300 rounded-full overflow-hidden">
                                      <img
                                        src={
                                          review.profile_photo_url ||
                                          `https://ui-avatars.com/api/?name=${encodeURIComponent(review.author_name || "User")}&background=random`
                                        }
                                        alt={review.author_name || "Reviewer"}
                                        className="h-full w-full object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                    </div>
                                    <div>
                                      <p className="font-medium">
                                        {review.author_name || "Anonymous"}
                                      </p>
                                      <div className="flex items-center">
                                        <div className="flex text-yellow-500">
                                          {[...Array(5)].map((_, i) => (
                                            <span key={i}>
                                              {i < (review.rating || 0)
                                                ? "★"
                                                : "☆"}
                                            </span>
                                          ))}
                                        </div>
                                        <span className="ml-2 text-sm text-gray-500">
                                          {review.relative_time_description ||
                                            "No date"}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                  <p className="text-gray-700 text-sm">
                                    {review.text || "No review text"}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                  </div>
                </div>
              ) : (
                <div className="text-center p-8">
                  <p className="text-red-500">
                    Failed to load place details. Please try again.
                  </p>
                </div>
              )}
            </div>

            <div className="sticky bottom-0 bg-white p-4 border-t">
              <button
                onClick={closePopup}
                className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-2 px-4 rounded transition-colors w-full"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SearchLeads;
