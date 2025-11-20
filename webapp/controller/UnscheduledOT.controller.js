sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/library",
    "sap/ui/core/message/Message",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment",
  ],
  function (
    Controller,
    Filter,
    FilterOperator,
    JSONModel,
    coreLibrary,
    Message,
    MessageBox,
    Fragment
  ) {
    "use strict";

    return Controller.extend("ptmwmassaction.controller.UnscheduledOT", {
      /**
       * @override
       * @returns {void|undefined}
       */
      onInit: function () {
        this.getView().setBusy(true);
        this._oMessageManager = sap.ui.getCore().getMessageManager();
        var oMessageModel = this._oMessageManager.getMessageModel();
        this.getView().setModel(oMessageModel, "message");
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        this.byId("UnschOTTable").addStyleClass("customTableTitleColor");
        // Create and set the shared model
        var largeUnscheduledOTModel =  new JSONModel({ modelData: [] });
        largeUnscheduledOTModel.setSizeLimit(25000);
          
        this.getView().setModel(largeUnscheduledOTModel,"UnschOTModel");

        this.getView().setModel(
          new JSONModel({
            ReasonCol: "ReasonText",
            DOTCol: "DisApproveOt",
            LayoffCol: "LayoffTime",
            ApproveOTCol: "ApproveOt",
            ApproveCallOTCol: "ApproveCallout",
          }),
          "UnschOTColumnModel"
        );
        this._initialDataLoaded = "";

        oRouter
          .getRoute("TargetUnschOT")
          .attachPatternMatched(this._onRouteMatched, this);
      },
      onSearchActionTable: function () {
        this._onRouteMatched();
      },
      onClearDateRange: function () {
        var that = this;

        sap.m.MessageBox.warning(
          "All unsaved changes will be lost, Do you want to proceed ?",
          {
            onClose: function (sAction) {
              that._onRouteMatched();
            },
          }
        );
      },
      onBackPress: function (oEvent) {
        this.byId("UnschOTTable").destroyColumns();
        this.byId("dpFromDate").setValue("");
        this.byId("dpToDate").setValue("");
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        oRouter.navTo("TargetEmployeeList");
      },
      _onRouteMatched: async function (oEvent) {

        let oSuperUserModel = this.getOwnerComponent().getModel("SuperUserModel");
        this._IsSuperUser = oSuperUserModel.getData().IsSuperUser;
        

        //Messaging.removeAllMessages();
        this.getView().setBusy(true);
        let that = this;
        that._oMessageManager.removeAllMessages();
        that._ErrorFound = false;

        let dtStartDate = that.getView().byId("dpFromDate").getValue();
        let dtEndDate = that.getView().byId("dpToDate").getValue();

        let oStartDate = "";
        let oEndDate = "";

        if (!dtStartDate && !dtEndDate) {
          //dtStartDate = "2025-06-01";
          //dtEndDate = "2025-06-07";

          const currentDate = new Date();

          const weekDates = [];

          oStartDate = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth(),
            1
          );
          oEndDate = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth() + 1,
            0
          );

          let getOffsetDate = function (yourDate) {
            let offset = yourDate.getTimezoneOffset();
            yourDate = new Date(yourDate.getTime() - offset * 60 * 1000);
            return yourDate;
          };

          oStartDate = getOffsetDate(oStartDate);
          oEndDate = getOffsetDate(oEndDate);

          dtStartDate = oStartDate.toISOString().split("T")[0];
          dtEndDate = oEndDate.toISOString().split("T")[0];

          const oDatePicker1 = this.byId("dpFromDate");
          const oDatePicker2 = this.byId("dpToDate");

          oDatePicker1.setDateValue(oStartDate);
          oDatePicker2.setDateValue(oEndDate);
        }

        if (dtStartDate) {
          oStartDate = new Date(dtStartDate);
        }

        if (dtEndDate) {
          oEndDate = new Date(dtEndDate);
        }

        let aKeys = [];
        let oEmpModel = this.getOwnerComponent().getModel("EmpModel");
        let oModel = this.getOwnerComponent().getModel();

        let aData = oEmpModel.getData();
        let arrFinalData = [];

        for (var i = 0; i < aData.length; i++) {
          let sPernr = aData[i].Pernr;
          // sPernr = "02202538";
          let sEmpName = aData[i].EmplName;

          try {
            let singleResult = await this.getEachPernrUnschOTData(
              sPernr,
              sEmpName,
              oStartDate,
              oEndDate,
              this
            );
            singleResult.forEach(function (obj) {
              arrFinalData.push(obj);
            });
          } catch (error) {
            console.error("Error processing employee:", sPernr, error);
            that.getView().setBusy(false);
            return null; // or handle the error as needed
          }
        }
        that.getView().setBusy(false);

        arrFinalData = arrFinalData.map(function (obj) {
          obj.UserType = "L";
          return obj;
        });
        this._initialDataLoaded = JSON.stringify(arrFinalData);

        const oView = this.getView();
        let oUnschOTModel = oView.getModel("UnschOTModel");
        oUnschOTModel.setData({ modelData: arrFinalData });

        const oTable = this.getView().byId("UnschOTTable");
        if (oTable) {
          // oTable.destroyRows();
          // oTable.unbindRows();
          oTable.bindRows({
            path: "UnschOTModel>/modelData",
            templateShareable: true,
          });
          oTable.setTitle("Unschedule OT/Call Outs (" + arrFinalData.length + ")");
          oTable.setVisibleRowCount(7);
          //oTable.setVisibleRowCount(arrFinalData.length);
          if (oTable.getColumns().length === 0) {
            const oColumn = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Employee No" }),
              template: new sap.m.Text({ text: "{UnschOTModel>Pernr}" }),
              width: "7rem"
            });
            oTable.addColumn(oColumn);
            const oColumn1 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Employee Name" }),
              template: new sap.m.Text({ text: "{UnschOTModel>EmplName}" }),
              width: "13rem"
            });
            oTable.addColumn(oColumn1);

            const oColumn2 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Date" }),
              template: new sap.m.Text({
                //text: "{path: 'UnschOTModel>Begda',type: 'sap.ui.model.type.Date',formatOptions: {style: 'medium'}}",
                text: {
                      path: "UnschOTModel>Begda",
                      formatter: this.formatDate
                    }
              }),
              width: "6rem"
            });
            oTable.addColumn(oColumn2);
            this._applyGrayClass(oTable, [oColumn, oColumn1, oColumn2]);

            const oColumn3 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Standby" }),
              template: new sap.m.Text({ text: "{UnschOTModel>Standby}" }),
              width: "5rem"
            });
            oTable.addColumn(oColumn3);
            const oColumn4 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Planned Time" , wrapping: true}),
              template: new sap.m.Text({ text: "{UnschOTModel>PlannedTime}" }),
              width: "5rem"
            });
            oTable.addColumn(oColumn4);
            const oColumn5 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Start Time", wrapping: true }),
              template: new sap.m.Text({ text: "{UnschOTModel>Beguz}" }),
              width: "5rem"
            });
            oTable.addColumn(oColumn5);
            const oColumn51 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "End Time", wrapping: true }),
              template: new sap.m.Text({ text: "{UnschOTModel>Enduz}" }),
              width: "5rem"
            });
            oTable.addColumn(oColumn51);
            const oColumn6 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Planned Hrs", wrapping: true }),
              template: new sap.m.Text({ text: "{UnschOTModel>Stdaz}" }),
              width: "5rem"
            });
            oTable.addColumn(oColumn6);
            const oColumn7 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Actual Hrs", wrapping: true }),
              template: new sap.m.Text({ text: "{UnschOTModel>ActHrs}" }),
              width: "5rem"
            });
            oTable.addColumn(oColumn7);
            const oColumn8 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Tot Monthly Ovr", wrapping: true }),
              template: new sap.m.Text({ text: "{UnschOTModel>TotMonth}" }),
              width: "6rem"
            });
            oTable.addColumn(oColumn8);
            const oColumn9 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Unsch. Overtime", wrapping: true }),
              template: new sap.m.Text({ text: "{UnschOTModel>Unscheduled}" }),
              width: "6rem"
            });
            oTable.addColumn(oColumn9);
            const oColumn10 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Approve Callout (Y)", wrapping: true }),
              template: new sap.m.Input({
                value: "{UnschOTModel>ApproveCallout}",
                name: {
                  parts: [
                    "UnschOTColumnModel>/ApproveCallOTCol",
                    "UnschOTModel>Pernr",
                    "UnschOTModel>Begda",
                  ],
                  formatter: this.generateName.bind(this),
                },
              }),
              width: "6rem"
            });
            oTable.addColumn(oColumn10);
            const oColumn11 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Approve OT", required: true , wrapping: true}),
              template: new sap.m.Input({
                value: "{UnschOTModel>ApproveOt}",
                name: {
                  parts: [
                    "UnschOTColumnModel>/ApproveOTCol",
                    "UnschOTModel>Pernr",
                    "UnschOTModel>Begda",
                  ],
                  formatter: this.generateName.bind(this),
                },
              }),
              width: "6rem"
            });
            oTable.addColumn(oColumn11);
            const oColumn12 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Layoff OT", wrapping: true }),
              template: new sap.m.Input({
                value: "{UnschOTModel>LayoffTime}",
                name: {
                  parts: [
                    "UnschOTColumnModel>/LayoffCol",
                    "UnschOTModel>Pernr",
                    "UnschOTModel>Begda",
                  ],
                  formatter: this.generateName.bind(this),
                },
              }),
              width: "4rem"
            });
            oTable.addColumn(oColumn12);
            const oColumn13 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Disapprove OT", wrapping: true }),
              template: new sap.m.Input({
                value: "{UnschOTModel>DisApproveOt}",
                name: {
                  parts: [
                    "UnschOTColumnModel>/DOTCol",
                    "UnschOTModel>Pernr",
                    "UnschOTModel>Begda",
                  ],
                  formatter: this.generateName.bind(this),
                },
              }),
              width: "6rem"
            });
            oTable.addColumn(oColumn13);

            const oColumn14 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Reason" }),
              template: new sap.m.Input({
                value: "{UnschOTModel>ReasonText}",
                name: {
                  parts: [
                    "UnschOTColumnModel>/ReasonCol",
                    "UnschOTModel>Pernr",
                    "UnschOTModel>Begda",
                  ],
                  formatter: this.generateName.bind(this),
                },
              }),
              width: "15rem"
            });
            oTable.addColumn(oColumn14);

            const oColumn15 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "Callout Message" , wrapping: true}),
              template: new sap.m.Text({
                text: "{UnschOTModel>CalloutMessages}",
              }),
              width: "15rem"
            });
            oTable.addColumn(oColumn15);

            const oColumn16 = new sap.ui.table.Column({
              label: new sap.m.Label({ text: "OT Message" , wrapping: true}),
              template: new sap.m.Text({ text: "{UnschOTModel>OtMessages}" }),
              width: "15rem"
            });
            oTable.addColumn(oColumn16);
            
            oTable.setFixedColumnCount(3);
          }
        }
      },
      _applyGrayClass: function (oTable, aColumns) {
        aColumns.forEach(function (oColumn) {
          // Apply a custom class to each cell in the frozen columns
          oColumn.getTemplate().addStyleClass("frozenColumnGray");
          oColumn.getLabel().addStyleClass("columnHeaderBold");
          
          //oColumn.getTemplate().addStyleClass("columnHeaderGray");
        });
      },
      formatDate: function (oDate) {
        if (!oDate) return "";
        return sap.ui.core.format.DateFormat.getDateInstance({
          pattern: "dd.MM.yyyy",
        }).format(new Date(oDate));
      },
       tableRowsUpdated: function(oEvent){
        var oTable = this.byId("UnschOTTable");
        var oColumns = oTable.getColumns();
        for (let index = 0; index < oColumns.length; index++) {
          const oColumn = oColumns[index];
          if(oColumn) oColumn.setAutoResizable()
        }
      },
      generateName: function (colName, pernrValue, dateValue) {
        if (dateValue && typeof dateValue.toISOString != "undefined") {
          dateValue = dateValue.toISOString().split("T")[0];
        }
        return "inpUnschOT" + colName + "#@" + pernrValue + "#@" + dateValue;
      },

      getEachPernrUnschOTData: function (
        sPernr,
        sEmpName,
        oStartDate,
        oEndDate,
        that
      ) {
        return new Promise(function (resolve, reject) {
          let oModel = that.getOwnerComponent().getModel();
          let aFilters = [
            new Filter("Begda", FilterOperator.EQ, oStartDate),
            new Filter("Endda", FilterOperator.EQ, oEndDate),
            new Filter("Pernr", FilterOperator.EQ, sPernr),
            new Filter("Mode", FilterOperator.EQ, "ST"),
            new Filter("EmpType", FilterOperator.EQ, "L"),
          ];

          // Combine filters with AND
          var oCombinedFilter = new Filter({
            filters: aFilters,
            and: true,
          });

          let result = [];

          oModel.read("/Standy_headerSet", {
            filters: [oCombinedFilter],
            urlParameters: {
              $expand: "Unschedule_OP",
            },
            success: function (oData) {
              let finalData = [];
              if (oData.results[0]) {
                result = oData.results[0].Unschedule_OP.results;
                finalData = result.map(function (objEach) {
                  objEach.EmplName = sEmpName;
                  return objEach;
                });
              }

              resolve(finalData);
            },
            error: function (oError) {
              // Show error message
              sap.m.MessageBox.error("Error " + oError.message);
              that.getView().setBusy(false);
              reject(oError);
            },
          });
        });
      },
      onSavePress: async function () {
        var that = this;
        try {
          this.getView().setBusy(true);
          this._oMessageManager.removeAllMessages();
          this._ErrorFound = false;
          var oPayloadData = this.getView()
            .getModel("UnschOTModel")
            .getData().modelData;
          console.log(oPayloadData);
          console.log(JSON.parse(this._initialDataLoaded));
          oPayloadData = this.findChangedObjectsById(
            oPayloadData,
            JSON.parse(this._initialDataLoaded)
          );
          oPayloadData.forEach(function (v) {
            v.Begda = new Date(v.Begda.split("T")[0]);
            delete v.EmplName;
          });

          let oEmpModel = this.getOwnerComponent().getModel("EmpModel");
          let oModel = this.getOwnerComponent().getModel();

          let aData = oEmpModel.getData();

          for (let i = 0; i < oPayloadData.length; i++) {
            let obj = oPayloadData[i];

            let dateMsgPart = "";
            let pernrMsgPart = obj.Pernr;

            if (obj.Begda && typeof obj.Begda.toISOString != "undefined") {
              dateMsgPart = obj.Begda.toISOString().split("T")[0];
            } else if (obj.Begda.indexOf("T") > -1) {
              dateMsgPart = obj.Begda.split("T")[0];
            }

            if (
              parseFloat(obj.DisApproveOt) +
                parseFloat(obj.LayoffTime) +
                parseFloat(obj.ApproveOt) >
              parseFloat(obj.Unscheduled)
            ) {
              var oMessage = new Message({
                message:
                  "Invalid hour values for " +
                  pernrMsgPart +
                  " and " +
                  dateMsgPart,
                type: coreLibrary.MessageType.Error,
                target: "/Dummy",
                processor: that.getView().getModel(),
              });
              that._oMessageManager.addMessages(oMessage);
              that._ErrorFound = true;
            }

            if (
              (obj.ApproveCallout == "Y" || obj.ApproveCallout == "y") &&
              (parseFloat(obj.DisApproveOt) > 0 ||
                parseFloat(obj.LayoffTime) > 0 ||
                parseFloat(obj.ApproveOt) > 0)
            ) {
              var oMessage = new Message({
                message:
                  "Approve Callout cannot be Y if non zero hours value entered for " +
                  pernrMsgPart +
                  " and " +
                  dateMsgPart,
                type: coreLibrary.MessageType.Error,
                target: "/Dummy",
                processor: that.getView().getModel(),
              });
              that._oMessageManager.addMessages(oMessage);
              that._ErrorFound = true;
            }

            if (!obj.ReasonText) {
              var oMessage = new Message({
                message:
                  "Reason cannot be blank " +
                  pernrMsgPart +
                  " and " +
                  dateMsgPart,
                type: coreLibrary.MessageType.Error,
                target: "/Dummy",
                processor: that.getView().getModel(),
              });
              that._oMessageManager.addMessages(oMessage);
              that._ErrorFound = true;
            }
          }
          if (that._ErrorFound) {
            that.getView().setBusy(false);
            return;
          }

          var oPayloadDataWithIndicators = oPayloadData.map(function (obj) {
            if (obj.DisApproveOt && obj.DisApproveOt > 0) {
              obj.DisApproveOtInd = "X";
            } else {
              obj.DisApproveOtInd = "";
            }

            if (obj.LayoffTime && obj.LayoffTime > 0) {
              obj.LayoffInd = "X";
            } else {
              obj.LayoffInd = "";
            }

            if (obj.ApproveOt && obj.ApproveOt > 0) {
              obj.ApproveOtInd = "X";
            } else {
              obj.ApproveOtInd = "";
            }

            if (obj.ApproveCallout && (obj.ApproveCallout == "Y" || obj.ApproveCallout == "y")) {
              obj.ApproveCl6000 = "X";
              obj.ApproveCallout = "Y"; 
            } else {
              obj.ApproveCl6000 = "";
              obj.ApproveCallout = "";
            }

            obj.UserType = that._IsSuperUser == true ? "C":"L";

            return obj;
            // Convert map to desired structure
          });

          let arrPromises = [];

          for (var emp = 0; emp < aData.length; emp++) {
            let oEmp = aData[emp];
            let eachPayload = {};
            //oEmp.Pernr = "02202538";

            let arrEachPernrData = oPayloadDataWithIndicators.filter(function (
              op
            ) {
              if (oEmp.Pernr == op.Pernr) {
                return op;
              }
            });

            if (arrEachPernrData.length == 0) {
              // that.getView().setBusy(false);
              continue;
            }

            eachPayload.Pernr = arrEachPernrData[0].Pernr;
            eachPayload.Mode = "ST";
            eachPayload.Unschedule_OP = { results: arrEachPernrData };
            console.log(eachPayload);

            await that.PostData(eachPayload, oModel, that);
            //await this._createPostCall(oItem);
          }
          that.getView().setBusy(false);

          if (!that._ErrorFound) {
            MessageBox.show("Record updated successfully", {
              icon: MessageBox.Icon.INFORMATION,
              onClose: function (oAction) {
                //if (!that._ErrorFound) {
                that.onBackPress();
                that.getView().setBusy(false);
                //}
              },
            });
          }
        } catch (err) {
          MessageBox.error("Error occured while processing records.");

          var oMessage = new Message({
            message: JSON.stringify(err),
            type: coreLibrary.MessageType.Error,
            target: "/Dummy",
            processor: that.getView().getModel(),
          });
          that._oMessageManager.addMessages(oMessage);
          that._ErrorFound = true;
          that.getView().setBusy(false);
        }
      },
      findChangedObjectsById: function (newArray, oldArray) {
        const propertiesToCheck = [
          "ApproveOt",
          "LayoffTime",
          "DisApproveOt",
          "ReasonText",
          "ApproveCallout",
        ];

        // Create a map of old objects using Pernr+Begda as composite key
        const oldObjectsMap = new Map();
        oldArray.forEach((obj) => {
          obj.Begda = obj.Begda.split("T")[0];
          const key = `${obj.Pernr}_${obj.Begda}`;
          oldObjectsMap.set(key, obj);
        });

        return newArray.filter((newObj) => {
          if (newObj.Begda && typeof newObj.Begda.toISOString != "undefined") {
            newObj.Begda = newObj.Begda.toISOString().split("T")[0];
          } else if (newObj.Begda.indexOf("T") > -1) {
            newObj.Begda = newObj.Begda.split("T")[0];
          }

          const key = `${newObj.Pernr}_${newObj.Begda}`;
          const oldObj = oldObjectsMap.get(key);

          // If no matching object in oldArray, don't include it (or include if you want new objects)
          if (!oldObj) return false;

          // Check if any of the specified properties have changed
          const hasChanges = propertiesToCheck.some((prop) => {
            // Handle cases where property might be undefined in one object
            if (newObj[prop] === undefined && oldObj[prop] === undefined)
              return false;
            if (newObj[prop] === null && oldObj[prop] === null) return false;

            // If one has value and other doesn't, it's a change
            if (
              (newObj[prop] === undefined || newObj[prop] === null) !==
              (oldObj[prop] === undefined || oldObj[prop] === null)
            ) {
              return true;
            }

            // Special handling for Date objects
            if (newObj[prop] instanceof Date && oldObj[prop] instanceof Date) {
              return newObj[prop].getTime() !== oldObj[prop].getTime();
            }

            // Default comparison
            return newObj[prop] !== oldObj[prop];
          });

          return hasChanges;
        });
      },

      PostData: function (payload, oModel, that) {
        return new Promise(function (resolve, reject) {
          oModel.create("/Standy_headerSet", payload, {
            success: function (data, response) {
              resolve(data);
              var resultMessages = data?.Unschedule_OP?.results;
              for (var i = 0; i < resultMessages.length; i++) {
                var msgPernr = resultMessages[i].Pernr;
                var msgDate = resultMessages[i].Begda;

                if (
                  resultMessages[i].Begda &&
                  typeof resultMessages[i].Begda.toISOString != "undefined"
                ) {
                  msgDate = resultMessages[i].Begda.toISOString().split("T")[0];
                } else if (resultMessages[i].Begda.indexOf("T") > -1) {
                  msgDate = newObj.Begda.split("T")[0];
                }

                if (resultMessages[i]?.MessageType == "E") {
                  var oMessage = new Message({
                    message:
                      "For " +
                      msgPernr +
                      " and " +
                      msgDate +
                      " : " +
                      resultMessages[i]?.MessageText,
                    type: coreLibrary.MessageType.Error,
                    target: "/Dummy",
                    processor: that.getView().getModel(),
                  });
                  that._oMessageManager.addMessages(oMessage);
                  that._ErrorFound = true;
                }
                if (resultMessages[i]?.CalloutMessTy == "E") {
                  var oMessage = new Message({
                    message:
                      "For " +
                      msgPernr +
                      " and " +
                      msgDate +
                      " : " +
                      resultMessages[i]?.CalloutMessages,
                    type: coreLibrary.MessageType.Error,
                    target: "/Dummy",
                    processor: that.getView().getModel(),
                  });
                  that._oMessageManager.addMessages(oMessage);
                  that._ErrorFound = true;
                }
                if (resultMessages[i]?.OtMsgType == "E") {
                  var oMessage = new Message({
                    message:
                      "For " +
                      msgPernr +
                      " and " +
                      msgDate +
                      " : " +
                      resultMessages[i]?.OtMessages,
                    type: coreLibrary.MessageType.Error,
                    target: "/Dummy",
                    processor: that.getView().getModel(),
                  });
                  that._oMessageManager.addMessages(oMessage);
                  that._ErrorFound = true;
                }
              }
            },
            error: function (err) {
              reject(err);
            },
          });
        });
      },
      onAfterRendering: function () {
        var draggedValue = "";
        var isDragging = false;
        var isMouseDown = false;
        var that = this;

        $(document).on("mousedown", ".sapMInputBaseInner", function () {
          isDragging = true;
          draggedValue = $(this).val();
        });

        $(document).on("mousemove", ".sapMInputBaseInner", function (event) {
          event.preventDefault();
          if (isDragging) {
            var tableModel = that.getView().getModel("UnschOTModel");
            var tableData = tableModel.getData().modelData;
            var dataInp = $(this).prop("name");
            var arrDataInp = dataInp.split("#@");
            var dataPernr = arrDataInp[1];
            var dataDate = arrDataInp[2];
            if (arrDataInp[0].indexOf("inpUnschOT") > -1) {
              $(this).val(draggedValue);

              console.log(dataDate);
              console.log(dataPernr);
              for (var i = 0; i < tableData.length; i++) {
                let dateCompValue = "";
                if (
                  tableData[i].Begda &&
                  typeof tableData[i].Begda.toISOString != "undefined"
                ) {
                  dateCompValue =
                    tableData[i].Begda.toISOString().split("T")[0];
                } else if (tableData[i].Begda.indexOf("T") > -1) {
                  dateCompValue = tableData[i].Begda.split("T")[0];
                }

                if (
                  tableData[i].Pernr == dataPernr &&
                  dateCompValue == dataDate
                ) {
                  var arrObjKeys = Object.keys(tableData[i]);
                  let dataColumToCopy = arrDataInp[0].replace("inpUnschOT", "");
                  for (var j = 0; j < arrObjKeys.length; j++) {
                    if (arrObjKeys[j] == dataColumToCopy) {
                      tableData[i][arrObjKeys[j]] = draggedValue;
                      tableModel.setData({ modelData: tableData });
                      break;
                    }
                  }

                  break;
                }
              }
            }
          }
        });

        var that = this;
        $(document).on("mouseup", ".sapMInputBaseInner", function () {
          $(this).unbind("mousemove");
          isDragging = false;
        });
        $(document).mouseup(function () {
          isDragging = false;
        });
      },
      onMessagePopoverPress: function (oEvent) {
        var oButton = oEvent.getSource();

        // Load fragment if not already loaded
        if (!this._oMessagePopover) {
          Fragment.load({
            id: this.getView().getId(),
            name: "ptmwmassaction.view.MessagePopover",
            controller: this,
          }).then(
            function (oPopover) {
              this._oMessagePopover = oPopover;
              this.getView().addDependent(this._oMessagePopover);
              this._oMessagePopover.openBy(oButton);
            }.bind(this)
          );
        } else {
          this._oMessagePopover.openBy(oButton);
        }
      },
    });
  }
);
