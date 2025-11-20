sap.ui.define([
    "sap/ui/core/UIComponent",
    "ptmwmassaction/model/models",
    "sap/m/MessageBox"

], (UIComponent, models, MessageBox) => {
    "use strict";

    return UIComponent.extend("ptmwmassaction.Component", {
        metadata: {
            manifest: "json",
            interfaces: [
                "sap.ui.core.IAsyncContentCreation"
            ]
        },

        init() {
            // call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // set the device model
            this.setModel(models.createDeviceModel(), "device");

            // enable routing
            this.getRouter().initialize();
            
            // var oUserModel = new sap.ui.model.json.JSONModel();
            // if (sap.ushell && sap.ushell.Container) {
            //     var oUserModel = new sap.ui.model.json.JSONModel();
            //     var sUserId = sap.ushell.Container.getUser().getId();
            //     oUserModel.setData({ userId: sUserId });
            //     console.log("Logged-in User-ID:", sUserId);
            // } else {
            //     console.log("Not running in Fiori Launchpad Context.");
            // }
            // this.setModel(oUserModel, "userModel");

           
            // Initialize idle timer logic
            //this._initIdleTimer();
            this._setupInactivityTimer();
        },

        _setupInactivityTimer: function () {
            var that = this;
            var inactivityTime = 15 * 60 * 1000; // 10 minutes in milliseconds
            var warningTime = 14 * 60 * 1000; // Show warning after 9 minutes
            var inactivityTimer, warningTimer;
            var warned = false;

            function resetTimers() {
                clearTimeout(inactivityTimer);
                clearTimeout(warningTimer);

                warned = false;

                warningTimer = setTimeout(showWarning, warningTime);
                inactivityTimer = setTimeout(logoutUser, inactivityTime);
            }

            function showWarning() {
                if (!warned) {
                    warned = true;
                    MessageBox.warning(
                        "Your session has been inactive for 14 minutes. You will be redirected to the home page shortly if no action is taken.",
                        {
                            title: "Session Warning",
                            actions: [MessageBox.Action.OK],
                            onClose: function () {
                                // User acknowledged the warning, reset timers
                                resetTimers();
                            }
                        }
                    );
                }
            }

            function logoutUser() {
                
                MessageBox.error("Your session has expired due to inactivity. You will be redirected to the home page.", {
                        title: "Session Timeout",
                        onClose: function () {
                            window.location.reload();
                            const oRouter = that.getRouter();
                            oRouter.navTo("TargetEmployeeList");
                            window.location.reload();
                        }
                    });
               
            }

            // Listen for any user activity (mouse, keyboard, touch)
            ["click", "mousemove", "keydown", "scroll", "touchstart"].forEach(function (event) {
                document.addEventListener(event, resetTimers);
            });

            // Start timers initially
            resetTimers();
        }


        // _initIdleTimer: function () {
        //     let idleTime = 0;
        //     const idleLimit = 15 * 60 * 1000; // 15 minutes
        //     const warningTime = 14 * 60 * 1000; // 14 minutes (1 min before timeout)
        //     let warningShown = false;
        //     let idleTimer;

        //     const resetTimer = () => {
        //         idleTime = 0;
        //         warningShown = false;
        //         clearTimeout(idleTimer);
        //         idleTimer = setTimeout(checkIdle, 1000);
        //     };

        //     const checkIdle = () => {
        //         idleTime += 1000;

        //         if (idleTime === warningTime && !warningShown) {
        //             warningShown = true;
        //             MessageBox.warning(
        //                 "You have been idle for 14 minutes. You will be redirected to the home page soon if no action is taken.", {
        //                 title: "Session Warning"
        //             }
        //             );
        //         }

        //         if (idleTime >= idleLimit) {
        //             const that = this;
        //             MessageBox.error("Session timed out due to inactivity.", {
        //                 title: "Session Timeout",
        //                 onClose: function () {
        //                     const oRouter = that.getRouter();
        //                     oRouter.navTo("TargetEmployeeList");
        //                     window.location.reload();
        //                 }
        //             });
        //         } else {
        //             idleTimer = setTimeout(checkIdle, 1000);
        //         }
        //     };

        //     // Reset timer on user interaction
        //     $(document).on("mousemove keypress click scroll touchstart", resetTimer);
        //     resetTimer();
        // }       
    });
});