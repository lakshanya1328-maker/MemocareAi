import { useState } from "react";
import { useNavigate } from "react-router-dom";

function CaregiverLogin() {

  const navigate = useNavigate();

  const [phone, setPhone] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [message, setMessage] =
    useState("");

  const [loading, setLoading] =
    useState(false);


  // ==========================================
  // CAREGIVER LOGIN
  // ==========================================

  const handleLogin =
    async (e) => {

      e.preventDefault();

      setMessage("");


      if (
        !phone.trim() ||
        !password.trim()
      ) {

        setMessage(
          "Please enter your phone number and password."
        );

        return;

      }


      try {

        setLoading(true);


        // ======================================
        // CALL FASTAPI BACKEND
        // ======================================

        const response =
          await fetch(
            "http://127.0.0.1:8000/auth/caregiver/login",
            {

              method:
                "POST",

              headers: {

                "Content-Type":
                  "application/json"

              },

              body:
                JSON.stringify({

                  phone:
                    phone.trim(),

                  password:
                    password.trim()

                })

            }
          );


        const data =
          await response.json();


        // ======================================
        // LOGIN FAILED
        // ======================================

        if (!response.ok) {

          setMessage(
            data.detail ||
            "Invalid phone number or password."
          );

          return;

        }


        console.log(
          "Caregiver login response:",
          data
        );
        // ======================================
        // CHECK CAREGIVER ID
        // ======================================

        if (!data.caregiver_id) {

          console.error(
            "Caregiver ID missing:",
            data
          );

          setMessage(
            "Login successful, but caregiver ID was not returned."
          );

          return;

        }


        // ======================================
        // REMOVE OLD FAKE ID
        // ======================================

        localStorage.removeItem(
          "memoCareCaregiverId"
        );


        // ======================================
        // SAVE REAL MONGODB CAREGIVER ID
        // ======================================

        localStorage.setItem(
          "memoCareCaregiverId",
          data.caregiver_id
        );


        console.log(
          "Saved Caregiver ID:",
          data.caregiver_id
        );


        // ======================================
        // GO TO CAREGIVER DASHBOARD
        // ======================================

        navigate(
          "/caregiver-dashboard"
        );


      } catch (error) {

        console.error(
          "Caregiver login error:",
          error
        );


        setMessage(
          "Unable to connect to the server. Please make sure the backend is running."
        );


      } finally {

        setLoading(false);

      }

    };


  // ==========================================
  // INPUT STYLE
  // ==========================================

  const inputStyle = {

    width:
      "100%",

    padding:
      "14px",

    marginTop:
      "8px",

    borderRadius:
      "10px",

    border:
      "1px solid #d6dedc",

    fontSize:
      "16px",

    boxSizing:
      "border-box",

    outline:
      "none"

  };


  // ==========================================
  // UI
  // ==========================================

  return (

    <div
      style={{

        minHeight:
          "100vh",

        display:
          "flex",

        alignItems:
          "center",

        justifyContent:
          "center",

        background:
          "#f4f8f7",

        fontFamily:
          "Arial, Helvetica, sans-serif",

        padding:
          "20px",

        boxSizing:
          "border-box"

      }}
    >


      <div
        style={{

          width:
            "100%",

          maxWidth:
            "500px",

          background:
            "#ffffff",

          padding:
            "40px",

          borderRadius:
            "22px",

          boxShadow:
            "0 10px 35px rgba(0,0,0,0.08)",

          boxSizing:
            "border-box"

        }}
      >


        {/* HEADER */}

        <div
          style={{

            textAlign:
              "center",

            marginBottom:
              "35px"

          }}
        >

          <h1
            style={{

              margin:
                "0 0 10px",

              color:
                "#24756f",

              fontSize:
                "32px"

            }}
          >
            ❤️ Caregiver Login
          </h1>


          <p
            style={{

              margin:
                0,

              color:
                "#6b7a82",

              fontSize:
                "16px"

            }}
          >
            Welcome back to MemoCare
          </p>

        </div>



        {/* LOGIN FORM */}

        <form
          onSubmit={
            handleLogin
          }
        >


          {/* PHONE */}

          <div
            style={{

              marginBottom:
                "20px"

            }}
          >

            <label
              style={{

                fontSize:
                  "16px",

                color:
                  "#263640"

              }}
            >
              Phone Number
            </label>


            <input
              type="tel"

              value={
                phone
              }

              onChange={(e) =>
                setPhone(
                  e.target.value
                )
              }

              placeholder=
                "Enter your phone number"

              style={
                inputStyle
              }

              required

              disabled={
                loading
              }
            />

          </div>



          {/* PASSWORD */}

          <div
            style={{

              marginBottom:
                "10px"

            }}
          >

            <label
              style={{

                fontSize:
                  "16px",

                color:
                  "#263640"

              }}
            >
              Password
            </label>


            <input
              type="password"

              value={
                password
              }

              onChange={(e) =>
                setPassword(
                  e.target.value
                )
              }

              placeholder=
                "Enter your password"

              style={
                inputStyle
              }

              required

              disabled={
                loading
              }
            />

          </div>



          {/* FORGOT PASSWORD */}

          <div
            style={{

              textAlign:
                "right",

              marginTop:
                "10px"

            }}
          >

            <button
              type="button"

              onClick={() => navigate("/forgot-password?role=caregiver")}

              style={{

                border:
                  "none",

                background:
                  "transparent",

                color:
                  "#24756f",

                cursor:
                  "pointer",

                fontSize:
                  "14px"

              }}
            >
              Forgot Password?
            </button>

          </div>



          {/* ERROR MESSAGE */}

          {
            message && (

              <p
                style={{

                  color:
                    "#c0392b",

                  textAlign:
                    "center",

                  marginTop:
                    "20px"

                }}
              >
                {message}
              </p>

            )
          }



          {/* LOGIN BUTTON */}

          <button
            type="submit"

            disabled={
              loading
            }

            style={{

              width:
                "100%",

              marginTop:
                "25px",

              padding:
                "15px",

              border:
                "none",

              borderRadius:
                "10px",

              background:

                loading
                  ? "#8ab9b4"
                  : "#24756f",

              color:
                "white",

              fontSize:
                "17px",

              fontWeight:
                "bold",

              cursor:

                loading
                  ? "not-allowed"
                  : "pointer"

            }}
          >

            {
              loading
                ? "Logging in..."
                : "Login as Caregiver"
            }

          </button>


        </form>



        {/* REGISTER */}

        <p
          style={{

            textAlign:
              "center",

            marginTop:
              "28px",

            color:
              "#6b7a82"

          }}
        >

          Don't have a caregiver account?{" "}

          <span
            onClick={() =>
              navigate(
                "/register/caregiver"
              )
            }

            style={{

              color:
                "#24756f",

              fontWeight:
                "bold",

              cursor:
                "pointer"

            }}
          >
            Register
          </span>

        </p>



        {/* BACK */}

        <div
          style={{

            textAlign:
              "center",

            marginTop:
              "15px"

          }}
        >

          <button
            type="button"

            onClick={() =>
              navigate(
                "/register"
              )
            }

            style={{

              border:
                "none",

              background:
                "transparent",

              color:
                "#6b7a82",

              cursor:
                "pointer",

              fontSize:
                "14px"

            }}
          >
            ← Back
          </button>

        </div>


      </div>


    </div>

  );

}


export default CaregiverLogin;