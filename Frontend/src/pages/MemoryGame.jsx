import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../config";

function MemoryGame() {
  const navigate = useNavigate();

  const cardValues = [
    "🧠",
    "❤️",
    "🌸",
    "⭐",
    "🐶",
    "🍎"
  ];

  const createCards = () => {
    const cards = [...cardValues, ...cardValues]
      .map((value, index) => ({
        id: index,
        value,
        flipped: false,
        matched: false
      }))
      .sort(() => Math.random() - 0.5);

    return cards;
  };

  const [cards, setCards] = useState(createCards);
  const [flippedCards, setFlippedCards] = useState([]);
  const [moves, setMoves] = useState(0);
  const [matchedPairs, setMatchedPairs] = useState(0);
  const [gameCompleted, setGameCompleted] =
    useState(false);
  const [isChecking, setIsChecking] =
    useState(false);

  const handleCardClick = (clickedCard) => {
    if (isChecking) {
      return;
    }

    if (clickedCard.flipped) {
      return;
    }

    if (clickedCard.matched) {
      return;
    }

    if (flippedCards.length === 2) {
      return;
    }

    const updatedCards = cards.map((card) =>
      card.id === clickedCard.id
        ? {
            ...card,
            flipped: true
          }
        : card
    );

    const newFlippedCards = [
      ...flippedCards,
      clickedCard.id
    ];

    setCards(updatedCards);
    setFlippedCards(newFlippedCards);

    if (newFlippedCards.length === 2) {
      setMoves((previousMoves) =>
        previousMoves + 1
      );

      setIsChecking(true);

      const firstCard = updatedCards.find(
        (card) =>
          card.id === newFlippedCards[0]
      );

      const secondCard = updatedCards.find(
        (card) =>
          card.id === newFlippedCards[1]
      );

      if (
        firstCard.value ===
        secondCard.value
      ) {
        setTimeout(() => {
          const matchedCards =
            updatedCards.map((card) =>
              card.id === firstCard.id ||
              card.id === secondCard.id
                ? {
                    ...card,
                    matched: true
                  }
                : card
            );

          setCards(matchedCards);
          setFlippedCards([]);
          setIsChecking(false);

          const newMatchedPairs =
            matchedPairs + 1;

          setMatchedPairs(
            newMatchedPairs
          );

          if (
            newMatchedPairs ===
            cardValues.length
          ) {
            setGameCompleted(true);
          }
        }, 500);
      } else {
        setTimeout(() => {
          const hiddenCards =
            updatedCards.map((card) =>
              card.id === firstCard.id ||
              card.id === secondCard.id
                ? {
                    ...card,
                    flipped: false
                  }
                : card
            );

          setCards(hiddenCards);
          setFlippedCards([]);
          setIsChecking(false);
        }, 900);
      }
    }
  };

  const restartGame = () => {
    setCards(createCards());
    setFlippedCards([]);
    setMoves(0);
    setMatchedPairs(0);
    setGameCompleted(false);
    setIsChecking(false);
  };

  const progress =
    (matchedPairs / cardValues.length) * 100;

  useEffect(() => {
    if (!gameCompleted) return;
    const patientId = localStorage.getItem("memoCarePatientId");
    if (!patientId) return;
    fetch(`${API_BASE_URL}/patients/${patientId}/activity`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activity_type: "memory_game",
        value: moves,
        metadata: {
          completed: true,
          matched_pairs: matchedPairs
        }
      })
    }).catch((error) => console.error("Unable to record game activity:", error));
  }, [gameCompleted, matchedPairs, moves]);

  return (
    <div
      className="memory-game-page"
      style={{
        minHeight: "100vh",
        background: "#f4f8f7",
        fontFamily:
          "Arial, Helvetica, sans-serif",
        padding: "30px",
        boxSizing: "border-box"
      }}
    >
      {/* HEADER */}

      <div
        style={{
          maxWidth: "900px",
          margin: "0 auto"
        }}
      >
        <button
          onClick={() =>
            navigate("/dashboard")
          }
          style={{
            border: "none",
            background: "#ffffff",
            color: "#24756f",
            padding: "12px 18px",
            borderRadius: "10px",
            cursor: "pointer",
            fontSize: "15px",
            fontWeight: "bold",
            boxShadow:
              "0 4px 12px rgba(0,0,0,0.08)",
            marginBottom: "25px"
          }}
        >
          ← Back to Dashboard
        </button>

        <div
          style={{
            background: "#ffffff",
            borderRadius: "20px",
            padding: "30px",
            boxShadow:
              "0 6px 20px rgba(0,0,0,0.06)",
            border:
              "1px solid #edf1f0"
          }}
        >
          {/* TITLE */}

          <div
            style={{
              textAlign: "center",
              marginBottom: "30px"
            }}
          >
            <div
              style={{
                fontSize: "55px"
              }}
            >
              🧠🎮
            </div>

            <h1
              style={{
                color: "#263640",
                marginBottom: "10px"
              }}
            >
              Memory Matching Game
            </h1>

            <p
              style={{
                color: "#6b7a82",
                fontSize: "16px",
                lineHeight: "1.6"
              }}
            >
              Match the same cards to exercise
              your memory and attention.
            </p>
          </div>

          {/* GAME STATS */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(3, 1fr)",
              gap: "15px",
              marginBottom: "25px"
            }}
          >
            <div
              style={{
                background: "#e7f5f2",
                padding: "18px",
                borderRadius: "14px",
                textAlign: "center"
              }}
            >
              <p
                style={{
                  margin: "0 0 8px",
                  color: "#5f7170"
                }}
              >
                Moves
              </p>

              <h2
                style={{
                  margin: 0,
                  color: "#24756f"
                }}
              >
                {moves}
              </h2>
            </div>

            <div
              style={{
                background: "#fff8e7",
                padding: "18px",
                borderRadius: "14px",
                textAlign: "center"
              }}
            >
              <p
                style={{
                  margin: "0 0 8px",
                  color: "#786b4d"
                }}
              >
                Matches
              </p>

              <h2
                style={{
                  margin: 0,
                  color: "#a66b00"
                }}
              >
                {matchedPairs} / {cardValues.length}
              </h2>
            </div>

            <div
              style={{
                background: "#eef5ff",
                padding: "18px",
                borderRadius: "14px",
                textAlign: "center"
              }}
            >
              <p
                style={{
                  margin: "0 0 8px",
                  color: "#63758a"
                }}
              >
                Progress
              </p>

              <h2
                style={{
                  margin: 0,
                  color: "#3f6fa3"
                }}
              >
                {Math.round(progress)}%
              </h2>
            </div>
          </div>

          {/* PROGRESS BAR */}

          <div
            style={{
              width: "100%",
              height: "12px",
              background: "#e8eeee",
              borderRadius: "20px",
              overflow: "hidden",
              marginBottom: "30px"
            }}
          >
            <div
              style={{
                width: `${progress}%`,
                height: "100%",
                background: "#24756f",
                transition:
                  "width 0.3s ease"
              }}
            />
          </div>

          {/* GAME COMPLETED MESSAGE */}

          {gameCompleted && (
            <div
              style={{
                background: "#e7f5f2",
                border:
                  "1px solid #b9e2d9",
                padding: "20px",
                borderRadius: "15px",
                textAlign: "center",
                marginBottom: "25px"
              }}
            >
              <h2
                style={{
                  margin: "0 0 10px",
                  color: "#24756f"
                }}
              >
                🎉 Excellent!
              </h2>

              <p
                style={{
                  margin: 0,
                  color: "#46615d"
                }}
              >
                You completed the memory game
                in {moves} moves!
              </p>
            </div>
          )}

          {/* MEMORY CARDS */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(4, minmax(80px, 1fr))",
              gap: "15px",
              maxWidth: "600px",
              margin: "0 auto"
            }}
          >
            {cards.map((card) => {
              const isVisible =
                card.flipped ||
                card.matched;

              return (
                <button
                  key={card.id}
                  onClick={() =>
                    handleCardClick(card)
                  }
                  disabled={
                    card.matched ||
                    isChecking
                  }
                  style={{
                    aspectRatio: "1",
                    border: "none",
                    borderRadius: "16px",
                    cursor:
                      card.matched ||
                      isChecking
                        ? "default"
                        : "pointer",

                    background: card.matched
                      ? "#dff3ee"
                      : isVisible
                      ? "#ffffff"
                      : "#24756f",

                    color: isVisible
                      ? "#263640"
                      : "#ffffff",

                    fontSize: "38px",

                    boxShadow:
                      isVisible
                        ? "0 4px 12px rgba(0,0,0,0.08)"
                        : "0 5px 15px rgba(36,117,111,0.2)",

                    transform: isVisible
                      ? "scale(1)"
                      : "scale(0.98)",

                    transition:
                      "all 0.25s ease",

                    opacity:
                      card.matched
                        ? 0.8
                        : 1
                  }}
                >
                  {isVisible
                    ? card.value
                    : "?"}
                </button>
              );
            })}
          </div>

          {/* RESTART BUTTON */}

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginTop: "35px"
            }}
          >
            <button
              onClick={restartGame}
              style={{
                border: "none",
                background: "#24756f",
                color: "#ffffff",
                padding:
                  "14px 28px",
                borderRadius: "10px",
                cursor: "pointer",
                fontSize: "16px",
                fontWeight: "bold",
                boxShadow:
                  "0 5px 14px rgba(36,117,111,0.2)"
              }}
            >
              🔄 Restart Game
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MemoryGame;