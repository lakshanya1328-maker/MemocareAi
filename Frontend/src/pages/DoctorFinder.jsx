import { API_BASE_URL } from "../config";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";



function DoctorFinder() {
  const navigate = useNavigate();
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("");
  const [providers, setProviders] = useState([]);
  const [searchedLocation, setSearchedLocation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [mapsFallbackUrl, setMapsFallbackUrl] = useState("");

  const searchDoctors = async (event) => {
    event.preventDefault();

    if (!district.trim()) {
      setError("Enter a district or city to search.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setHasSearched(false);
      setMapsFallbackUrl("");
      setProviders([]);

      const response = await fetch(`${API_BASE_URL}/doctors/search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          district: district.trim(),
          state: state.trim() || undefined,
        }),
      });

      const contentType = response.headers.get("content-type") || "";

      const data = contentType.includes("application/json")
        ? await response.json()
        : null;

      if (!response.ok) {
        const detail =
          data?.detail || "Unable to search doctor listings.";

        if (response.status === 503 || response.status === 502) {
          const searchLocation = [district.trim(), state.trim()]
            .filter(Boolean)
            .join(", ");

          const query = `neurologist Alzheimer's dementia specialist in ${searchLocation}`;

          setMapsFallbackUrl(
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
          );

          setError(
            "Our local doctor database is temporarily unavailable. You can search nearby providers using the map."
          );

          return;
        }

        throw new Error(detail);
      }

      if (!data || !Array.isArray(data.providers)) {
        throw new Error(
          "The doctor listings service returned an incomplete result."
        );
      }

      setProviders(data.providers);

      setSearchedLocation(
        data.search_location ||
          [district.trim(), state.trim()].filter(Boolean).join(", ")
      );

      setHasSearched(true);

    } catch (searchError) {
      console.error("Doctor search error:", searchError);

      setError(
        searchError.message || "Unable to search doctor listings."
      );

      const searchLocation = [district.trim(), state.trim()]
        .filter(Boolean)
        .join(", ");

      const query = `neurologist Alzheimer's dementia specialist in ${searchLocation}`;

      setMapsFallbackUrl(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="doctor-finder-page">
      <nav className="navbar">
        <div
          className="logo clickable"
          onClick={() => navigate("/")}
        >
          <span className="logo-icon">
            <BrandMark />
          </span>
          <span>MemoCare AI</span>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={() => navigate("/prediction-result")}
        >
          ← Back to MRI result
        </button>
      </nav>

      <main className="doctor-finder-content">
        <header className="doctor-finder-header">
          <span className="tag">FIND LOCAL CARE</span>

          <h1>Find a neurologist</h1>

          <p>
            Search for neurologists and memory-care providers by district.
            Review clinic details and contact the provider directly.
          </p>
        </header>

        <section
          className="doctor-search-card"
          aria-labelledby="doctor-search-title"
        >
          <div className="doctor-search-intro">
            <span className="doctor-search-icon" aria-hidden="true">
              ⌖
            </span>

            <div>
              <h2 id="doctor-search-title">
                Where should we look?
              </h2>

              <p>
                Enter a district or city. Add a state to narrow the results.
              </p>
            </div>
          </div>

          <form onSubmit={searchDoctors}>
            <div className="doctor-search-fields">
              <label>
                <span className="doctor-field-label">
                  District or city
                </span>

                <input
                  type="text"
                  value={district}
                  onChange={(event) => {
                    setDistrict(event.target.value);
                    setMapsFallbackUrl("");
                    setError("");
                  }}
                  placeholder="e.g. Madurai"
                  autoComplete="address-level2"
                  maxLength={100}
                  required
                />
              </label>

              <label>
                <span className="doctor-field-label">
                  State or region{" "}
                  <span className="optional-label">
                    Optional
                  </span>
                </span>

                <input
                  type="text"
                  value={state}
                  onChange={(event) => {
                    setState(event.target.value);
                    setMapsFallbackUrl("");
                    setError("");
                  }}
                  placeholder="e.g. Tamil Nadu"
                  autoComplete="address-level1"
                  maxLength={100}
                />
              </label>
            </div>

            {error && (
              <p className="doctor-search-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="primary-button"
              disabled={loading}
            >
              {loading ? "Searching listings..." : "Search doctor"}
            </button>
          </form>

          {mapsFallbackUrl && (
            <div className="doctor-map-fallback" role="status">
              <p>
                You can also explore neurologists and nearby hospitals
                through OpenStreetMap-powered Google Maps search.
              </p>

              <a
                className="doctor-map-fallback-link"
                href={mapsFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Search nearby doctors on Google Maps ↗
              </a>
            </div>
          )}

          <p className="doctor-privacy-note">
            Only your district and state are used for this search.
            Your MRI and prediction are not sent to Google.
          </p>
        </section>

        {loading && (
          <p className="doctor-search-status" role="status">
            Looking for local provider listings...
          </p>
        )}

        {hasSearched && (
          <section className="doctor-results" aria-live="polite">
            <div className="doctor-results-heading">
              <div>
                <p className="google-maps-attribution">
                  OpenStreetMap / Local Provider Listings
                </p>

                <h2>
                  Providers near {searchedLocation}
                </h2>
              </div>

              <span className="doctor-result-count">
                {providers.length}{" "}
                {providers.length === 1 ? "listing" : "listings"}
              </span>
            </div>

            {providers.length > 0 ? (
              <div className="doctor-results-grid">
                {providers.map((provider) => (
                  <article
                    className="doctor-card"
                    key={provider.id || provider.name}
                  >
                    <div className="doctor-card-heading">
                      <div>
                        <h3>{provider.name}</h3>

                        <p className="doctor-address">
                          {provider.address || "Address not available"}
                        </p>
                      </div>

                      {provider.rating != null && (
                        <div
                          className="doctor-rating"
                          aria-label={`${provider.rating} out of 5 stars`}
                        >
                          <strong>
                            ★ {Number(provider.rating).toFixed(1)}
                          </strong>

                          <span>
                            {provider.review_count || 0} reviews
                          </span>
                        </div>
                      )}
                    </div>

                    {provider.speciality && (
                      <div className="doctor-speciality">
                        <strong>Speciality:</strong>{" "}
                        {provider.speciality}
                      </div>
                    )}

                    {provider.is_neurology_specialist && (
                      <span className="doctor-specialist-badge">
                        Neurology-related listing
                      </span>
                    )}

                    <div className="doctor-card-actions">
                      {provider.phone ? (
                        <a
                          className="doctor-contact-link"
                          href={`tel:${provider.phone}`}
                        >
                          Call {provider.phone}
                        </a>
                      ) : (
                        <span className="doctor-no-contact">
                          Phone not listed
                        </span>
                      )}

                      {provider.website && (
                        <a
                          className="doctor-secondary-link"
                          href={provider.website}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Clinic website ↗
                        </a>
                      )}

                      {provider.maps_url && (
                        <a
                          className="doctor-secondary-link"
                          href={provider.maps_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View location on map ↗
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="doctor-empty-state">
                <h3>No matching listings found</h3>

                <p>
                  Try another nearby city or check the spelling of
                  your district.
                </p>
              </div>
            )}

            <p className="doctor-listing-disclaimer">
              Provider details are based on publicly available listings.
              A hospital listing or speciality tag does not confirm that
              a neurologist is currently available. Please verify the
              doctor's qualifications, speciality and appointment
              availability before booking.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

export default DoctorFinder;
