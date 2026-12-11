import { useState } from "react";
import { useNavigate } from "react-router-dom";
import BrandMark from "../BrandMark";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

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

      const response = await fetch(`${API_BASE_URL}/doctors/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          district: district.trim(),
          state: state.trim() || undefined
        })
      });
      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await response.json()
        : null;

      if (!response.ok) {
        const detail = data?.detail || "Unable to search doctor listings.";
        if (
          response.status === 503 &&
          detail.includes("GOOGLE_PLACES_API_KEY")
        ) {
          const searchLocation = [district.trim(), state.trim()]
            .filter(Boolean)
            .join(", ");
          const query = `neurologist Alzheimer's disease dementia specialist in ${searchLocation}`;
          setMapsFallbackUrl(
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
          );
          return;
        }
        throw new Error(detail);
      }

      if (!Array.isArray(data.providers)) {
        throw new Error("The doctor listings service returned an incomplete result.");
      }

      setProviders(data.providers);
      setSearchedLocation(data.search_location || district.trim());
      setHasSearched(true);
    } catch (searchError) {
      setError(searchError.message || "Unable to search doctor listings.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="doctor-finder-page">
      <nav className="navbar">
        <div className="logo clickable" onClick={() => navigate("/")}>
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

        <section className="doctor-search-card" aria-labelledby="doctor-search-title">
          <div className="doctor-search-intro">
            <span className="doctor-search-icon" aria-hidden="true">⌖</span>
            <div>
              <h2 id="doctor-search-title">Where should we look?</h2>
              <p>Enter a district or city. Add a state to narrow the results.</p>
            </div>
          </div>

          <form onSubmit={searchDoctors}>
            <div className="doctor-search-fields">
              <label>
                <span className="doctor-field-label">District or city</span>
                <input
                  type="text"
                  value={district}
                  onChange={(event) => {
                    setDistrict(event.target.value);
                    setMapsFallbackUrl("");
                  }}
                  placeholder="e.g. Coimbatore"
                  autoComplete="address-level2"
                  maxLength={100}
                  required
                />
              </label>
              <label>
                <span className="doctor-field-label">
                  State or region <span className="optional-label">Optional</span>
                </span>
                <input
                  type="text"
                  value={state}
                  onChange={(event) => {
                    setState(event.target.value);
                    setMapsFallbackUrl("");
                  }}
                  placeholder="e.g. Tamil Nadu"
                  autoComplete="address-level1"
                  maxLength={100}
                />
              </label>
            </div>

            {error && <p className="doctor-search-error" role="alert">{error}</p>}

            {!mapsFallbackUrl && (
              <button type="submit" className="primary-button" disabled={loading}>
                {loading ? "Searching listings..." : "Search doctor"}
              </button>
            )}
          </form>

          {mapsFallbackUrl && (
            <div className="doctor-map-fallback" role="status">
              <a
                className="doctor-map-fallback-link"
                href={mapsFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Search doctor ↗
              </a>
            </div>
          )}

          <p className="doctor-privacy-note">
            Only your district and state are used for this search. Your MRI and
            prediction are not sent to Google.
          </p>
        </section>

        {loading && (
          <p className="doctor-search-status" role="status">
            Looking for local provider listings…
          </p>
        )}

        {hasSearched && (
          <section className="doctor-results" aria-live="polite">
            <div className="doctor-results-heading">
              <div>
                <p className="google-maps-attribution" translate="no">Google Maps</p>
                <h2>Providers near {searchedLocation}</h2>
              </div>
              <span className="doctor-result-count">
                {providers.length} {providers.length === 1 ? "listing" : "listings"}
              </span>
            </div>

            {providers.length > 0 ? (
              <div className="doctor-results-grid">
                {providers.map((provider) => (
                  <article className="doctor-card" key={provider.id || provider.name}>
                    <div className="doctor-card-heading">
                      <div>
                        <h3>{provider.name}</h3>
                        <p className="doctor-address">{provider.address}</p>
                      </div>
                      {provider.rating != null && (
                        <div className="doctor-rating" aria-label={`${provider.rating} out of 5 stars`}>
                          <strong>★ {Number(provider.rating).toFixed(1)}</strong>
                          <span>{provider.review_count || 0} reviews</span>
                        </div>
                      )}
                    </div>

                    <div className="doctor-card-actions">
                      {provider.phone ? (
                        <a className="doctor-contact-link" href={`tel:${provider.phone}`}>
                          Call {provider.phone}
                        </a>
                      ) : (
                        <span className="doctor-no-contact">Phone not listed</span>
                      )}
                      {provider.website && (
                        <a
                          className="doctor-secondary-link"
                          href={provider.website}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Clinic website
                        </a>
                      )}
                      {provider.maps_url && (
                        <a
                          className="doctor-secondary-link"
                          href={provider.maps_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View on Google Maps ↗
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="doctor-empty-state">
                <h3>No matching listings found</h3>
                <p>Try a nearby city or add the state to make the search more specific.</p>
              </div>
            )}

            <p className="doctor-listing-disclaimer">
              Listings, contact details, and public ratings are supplied by Google Maps.
              Ratings are not a measure of clinical expertise or treatment outcomes.
              Please verify a provider’s qualifications and availability before booking.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

export default DoctorFinder;
