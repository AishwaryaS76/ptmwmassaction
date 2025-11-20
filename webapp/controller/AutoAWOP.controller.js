sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
    "sap/ui/core/message/Message",
    "sap/ui/core/library",
    "sap/m/Input",
    "sap/m/Table",
    "sap/m/Column",
    "sap/m/Text",
    "sap/m/ColumnListItem",
    "sap/ui/model/json/JSONModel",
    "sap/m/Title",
    "sap/m/Toolbar"
  ],
  function (
    Controller,
    Filter,
    FilterOperator,
    Fragment,
    MessageBox,
    Message,
    coreLibrary,
    Input,
    Table,
    Column,
    Text,
    ColumnListItem,
    JSONModel,
    Title,
    Toolbar
  ) {
    "use strict";

    return Controller.extend("ptmwmassaction.controller.AutoAWOP", {
      /**
       * @override
       * @returns {void|undefined}
       */
      onInit: function () {
        this._oMessageManager = sap.ui.getCore().getMessageManager();
        let oMessageModel = this._oMessageManager.getMessageModel();
        this.getView().setModel(oMessageModel, "message");
        this.getView().setBusy(true);
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        oRouter
          .getRoute("TargetAutoAWOP")
          .attachPatternMatched(this._onRouteMatched, this);

        var largeAWOPModel = new JSONModel();
        largeAWOPModel.setData({
            ReasonCol: "Reason",
            AbsenceTypeCol: "L2001",
            AttendanceTypeCol: "L2002",
          });
        
        largeAWOPModel.setSizeLimit(25000);

        this.getView().setModel(largeAWOPModel, "AWOPColumnModel");

      },
      onSearchActionTable: function () {
        this._onRouteMatched();
      },
      _onRouteMatched: function (oEvent) {

        window.onpopstate = () => {
          const oFromDate = this.getView().byId("dpFromDate"),
                oToDate = this.getView().byId("dpToDate");
          if (oFromDate) oFromDate.setValue("");
          if (oToDate) oToDate.setValue("");
        };
        
        this.getView().setBusy(true);
        let that = this;
        this._oMessageManager = sap.ui.getCore().getMessageManager();
        let oMessageModel = this._oMessageManager.getMessageModel();
        this.getView().setModel(oMessageModel, "message");
        this.byId("idErrorMessage").setVisible(false);
        let dtStartDate = this.byId("dpFromDate").getValue();
        let dtEndDate = this.byId("dpToDate").getValue();
        if (!dtStartDate && !dtEndDate) {
          const oDate = new Date();
          // First day of the month
          const oFirstDay = new Date(oDate.getFullYear(), oDate.getMonth(), 1);
          // Last day of the month
          const oLastDay = new Date(
            oDate.getFullYear(),
            oDate.getMonth() + 1,
            0
          );
          let oDatePicker1 = this.byId("dpFromDate");
          let oDatePicker2 = this.byId("dpToDate");
          oDatePicker1.setDateValue(oFirstDay);
          oDatePicker2.setDateValue(oLastDay);
          dtStartDate = oDatePicker1.getDateValue(); // this.byId("dpFromDate").getValue();
          dtEndDate = oDatePicker2.getDateValue(); //this.byId("dpToDate").getValue();
        }
        let aKeys = [],
          oModel = this.getOwnerComponent().getModel("EmpModel");
        if (oModel) {
          let aData = oModel.getData();
          for (let i = 0; i < aData.length; i++) {
            let oKey = aData[i].Pernr;
            aKeys.push(oKey);
          }
        }
        const sEntitySetPath = "/Standy_headerSet";
        this.fetchMultipleEntities(
          aKeys,
          sEntitySetPath,
          this.getOwnerComponent().getModel(),
          dtStartDate,
          dtEndDate
        )
          .then((aResults) => {
            let aFinalData = [];
            aResults.forEach(function (arrResultObj) {
              let oResultsData = arrResultObj.results,
                aOPSetData = oResultsData.flatMap(
                  (item) => item.Leave_OPSet01 || []
                );
              if (!aOPSetData.length) {
                return;
              }
              let aTempFinalData = JSON.parse(
                JSON.stringify(aOPSetData[0].results)
              );
              aTempFinalData.forEach(function (dataObj) {
                //dataObj.EmplName = oResultsData[0].Orgtx;
                aFinalData.push(dataObj);
              });
            });

            console.log("All entities loaded:", aFinalData);

            let oAutoAWOPModel = new sap.ui.model.json.JSONModel(aFinalData);
            oAutoAWOPModel.setSizeLimit(25000);
            this.getView().setModel(oAutoAWOPModel, "AutoAWOPModel");
            let aFinalDataCopy = JSON.parse(JSON.stringify(aFinalData)),
              oAutoAWOPModel_Old = new sap.ui.model.json.JSONModel(
                aFinalDataCopy
              );
            oAutoAWOPModel_Old.setSizeLimit(25000);

            this.getView().setModel(oAutoAWOPModel_Old, "AutoAWOPModel_Old");
            this.getView().setBusy(false);
            var oAutoModel = this.getView().getModel("AutoAWOPModel");
             const oTable = this.byId("idTableAutoAWOP");
            if (oTable) {
              oTable.destroy();
            }
            var oEmpModel = sap.ui.getCore().getModel("SelectedEmployeeModel");

            var aAutoData = oAutoModel.getData(); // Assuming { results: [...] }
            // Handle case if wrapped in { results: [...] }
            var aFinalTableData = aAutoData.results || aAutoData;
             
            if (oEmpModel) {
              var aEmpModel = oEmpModel.getData();
              aFinalTableData.forEach(function (record) {
                var match = aEmpModel.find(function (emp) {
                  return (
                    emp.Pernr.replace(/^0+/, "") ===
                    record.Pernr.replace(/^0+/, "")
                  );
                });

                if (match) {
                  record.Plans = match.Plans;
                  record.Orgeh = match.Orgeh;
                  record.EmplName = match.EmplName;
                }
              });
            }

            // If it was wrapped in results, set it back correctly
            if (aAutoData.results) {
              oAutoModel.setData({ results: aFinalTableData });
            } else {
              oAutoModel.setData(aFinalTableData);
            }

          // After table is bound and model data is available
            //var sHeaderText = "Auto AWOP (" + aFinalData.length + ")";
            var oTitle = new Title({
              text: "Auto AWOP (" + aFinalData.length + ")",
              level: "H2"
            }).addStyleClass("tableTitleText");

            var oTableAWOP = new Table(this.createId("idTableAutoAWOP"), {
              inset: false,
              growing: true,
              //headerText: sHeaderText,
              headerToolbar: new Toolbar({
                content: [oTitle]
              }),
              noDataText: "No records found. Please adjust your filters.",
              fixedLayout: true,
              growingThreshold: 7,
              columns: [
                new Column({
                  width: "8em",
                  header: new Text({ text: "Employee No" }),
                }),
                new Column({
                  width: "10em",
                  header: new Text({ text: "Employee Name" }),
                }),
                
                new Column({
                  width: "7em",
                  header: new Text({ text: "Org. Unit" }),
                }),
                new Column({
                  width: "7em",
                  header: new Text({ text: "Position" }),
                }),
                new Column({
                  width: "7em",
                  header: new Text({ text: "Date" }),
                }),
                new Column({
                  width: "6em",
                  header: new Text({ text: "Planned Working Time" }),
                }),
                new Column({
                  width: "7em",
                  header: new Text({ text: "Actual Working Hrs" }),
                }),
                new Column({
                  width: "7em",
                  header: new Text({ text: "Automatic AWOP" }),
                }),
                new Column({
                  width: "8em",
                  header: new Text({ text: "Absence Type" }),
                }),
                new Column({
                  width: "8em",
                  header: new Text({ text: "Attendance Type" }),
                }),
                new Column({ 
                  width: "8em",
                  header: new Text({ text: "Reason" }) }),
                new Column({ 
                  width: "8em",
                  header: new Text({ text: "Messages" }) }),
              ],
            });
            var oTemplate = new ColumnListItem({
              cells: [
                new Text({ text: "{AutoAWOPModel>Pernr}" }),
                new Text({ text: "{AutoAWOPModel>EmplName}" }),
                new Text({ text: "{AutoAWOPModel>Orgeh}" }),
                new Text({ text: "{AutoAWOPModel>Plans}" }),
                new Text({
                  text: {
                    path: "AutoAWOPModel>Begda",
                    formatter: this.formatDate,
                  },
                }),
                new Text({ text: "{AutoAWOPModel>Pws}" }),
                new Text({ text: "{AutoAWOPModel>Anzhl}" }),
                new Text({ text: "{AutoAWOPModel>Ltype}" }),
                new Input({
                  value: "{AutoAWOPModel>L2001}",
                  showValueHelp: true,
                  valueHelpRequest: this.onValueHelpAbsenseRequest.bind(this),
                  name: {
                    parts: [
                      "AWOPColumnModel>/AbsenceTypeCol",
                      "AutoAWOPModel>Pernr",
                      "AutoAWOPModel>Begda",
                    ],
                    formatter: this.generateName.bind(this),
                  },
                }),
                new Input({
                  value: "{AutoAWOPModel>L2002}",
                  showValueHelp: true,
                  valueHelpRequest: this.onValueHelpAttendanceRequest.bind(this),
                  name: {
                    parts: [
                      "AWOPColumnModel>/AttendanceTypeCol",
                      "AutoAWOPModel>Pernr",
                      "AutoAWOPModel>Begda",
                    ],
                    formatter: this.generateName.bind(this),
                  },
                }),
                new Input({
                  value: "{AutoAWOPModel>Reason}",
                  name: {
                    parts: [
                      "AWOPColumnModel>/ReasonCol",
                      "AutoAWOPModel>Pernr",
                      "AutoAWOPModel>Begda",
                    ],
                    formatter: this.generateName.bind(this),
                  },
                }),
                 new Text({ text: "{AutoAWOPModel>MessageText}" }),
              ],
            });

            // Bind items to the table
            oTableAWOP.bindItems({
              path: "AutoAWOPModel>/",
              template: oTemplate,
            });
            // Add table to a container in the view
            this.getView().byId("idtableContainer1").addItem(oTableAWOP);
            //oTableAWOP.setGrowingThreshold(7);
            //this.byId("oTableST").destroy();
          })
          .catch((err) => {
            console.error("Error fetching entities:", err);
            this.getView().setBusy(false);
          });
      },
      generateName: function (colName, pernrValue, dateValue) {
        if (dateValue && typeof dateValue.toISOString != "undefined") {
          dateValue = dateValue.toISOString().split("T")[0];
        } else if (dateValue && dateValue.indexOf("T") > -1) {
          dateValue = dateValue.split("T")[0];
        }
        return "inpAWOP" + colName + "#@" + pernrValue + "#@" + dateValue;
      },
      fetchMultipleEntities: function (
        aKeys,
        sEntitySetPath,
        oModel,
        dateFrom,
        dateTo
      ) {
        const aPromises = aKeys.map((sKey) => {
          return new Promise((resolve, reject) => {
            oModel.read(sEntitySetPath, {
              filters: [
                new Filter("Pernr", FilterOperator.EQ, sKey.replace(/^0+/, "")),
                new Filter("Ltype", FilterOperator.EQ, "AO"),
                new Filter("Mode", FilterOperator.EQ, "AB"),
                new Filter("Begda", FilterOperator.EQ, dateFrom),
                new Filter("Endda", FilterOperator.EQ, dateTo),
              ],
              urlParameters: {
                $expand: "Leave_OPSet01",
              },

              success: function (oData) {
                resolve(oData);
              },
              error: function (oError) {
                reject(oError);
              },
            });
          });
        });
        return Promise.all(aPromises); // Resolves with array of entity data
      },
      onValueHelpAbsenseRequest: function (oEvent) {
        var that = this;
        var oSource = oEvent.getSource(),
          oContext = oSource.getBindingContext("AutoAWOPModel"),
          sPath = oContext.getPath();
        let dtStartDate = this.byId("dpFromDate").getValue();
        let dtEndDate = this.byId("dpToDate").getValue();
        var sExcludedLtype = oContext.getObject().Ltype;
        if (!this._pDialog) {
          Fragment.load({
            name: "ptmwmassaction.view.AutoAWOPAbsenceType", // Without .fragment.xml
            controller: that,
          }).then(
            function (oDialog) {
              that._aDialog = oDialog;
              that.getView().addDependent(oDialog); // Optional but recommended for lifecycle
              oDialog.open();

              that._aDialog.setBusy(true);
            }.bind(this)
          );
        } else {
          that._aDialog.setBusy(true);
          that._aDialog.open();
        }
        this.selectedAbbValueHelpPath = sPath + "/" + "L2001";
        var oModel = this.getView().getModel();
        oModel.read("/LeaveTextSet", {
          filters: [
            new Filter(
              "Pernr",
              FilterOperator.EQ,
              oContext.getObject().Pernr.replace(/^0+/, "")
            ),
            new Filter("LeaveType", FilterOperator.EQ, "AO"),
            new Filter("Begda", FilterOperator.EQ, dtStartDate),
            new Filter("Endda", FilterOperator.EQ, dtEndDate),
          ],
          success: function (oData) {
            var oJSONModel = new sap.ui.model.json.JSONModel();
            oJSONModel.setData(oData);
            oJSONModel.setSizeLimit(25000);
            this.getView().setModel(oJSONModel, "AutoAWOPTableTypeData");
            var oData = this.getView()
              .getModel("AutoAWOPTableTypeData")
              .getData();

            // Separate the data based on Artvalue
            var aAData = oData.results.filter(function (item) {
              return item.Art01 === "A" && item.Subty !== sExcludedLtype;
            });

            // Create separate JSON models for each
            var oAttendanceModel = new sap.ui.model.json.JSONModel({
              results: aAData,
            });

            // Set models to the view (or core, depending on your use case)
            this.getView().setModel(oAttendanceModel, "AWOPAbsenseModel");
            that._aDialog.setBusy(false);
          }.bind(this),
          error: function (oError) {
            that._aDialog.setBusy(false);
            console.error("Error fetching OData:", oError);
          },
        });
      },
      onValueHelpAttendanceRequest: function (oEvent) {
        var that = this;
        var oSource = oEvent.getSource(),
          oContext = oSource.getBindingContext("AutoAWOPModel"),
          sPath = oContext.getPath();
        let dtStartDate = this.byId("dpFromDate").getValue();
        let dtEndDate = this.byId("dpToDate").getValue();
        var sExcludedLtype = oContext.getObject().Ltype;
        if (!this._pDialog) {
          Fragment.load({
            name: "ptmwmassaction.view.AutoAWOPAttendanceType", // Without .fragment.xml
            controller: that,
          }).then(
            function (oDialog) {
              that._pDialog = oDialog;
              that.getView().addDependent(oDialog); // Optional but recommended for lifecycle
              oDialog.open();

              that._pDialog.setBusy(true);
            }.bind(this)
          );
        } else {
          that._pDialog.setBusy(true);
          that._pDialog.open();
        }

        this.selectedAttValueHelpPath = sPath + "/" + "L2002";

        var oModel = this.getView().getModel();
        oModel.read("/LeaveTextSet", {
          filters: [
            new Filter(
              "Pernr",
              FilterOperator.EQ,
              oContext.getObject().Pernr.replace(/^0+/, "")
            ),
            new Filter("LeaveType", FilterOperator.EQ, "AO"),
            new Filter("Begda", FilterOperator.EQ, dtStartDate),
            new Filter("Endda", FilterOperator.EQ, dtEndDate),
          ],
          success: function (oData) {
            var oJSONModel = new sap.ui.model.json.JSONModel();
            oJSONModel.setData(oData);
            oJSONModel.setSizeLimit(25000);
            this.getView().setModel(oJSONModel, "AutoAWOPTableTypeData");
            var oData = this.getView()
              .getModel("AutoAWOPTableTypeData")
              .getData();

            // Separate the data based on Artvalue

            var aPData = oData.results.filter(function (item) {
              return item.Art01 === "P";
            });

            // Create separate JSON models for each
            var oAttendanceModel = new sap.ui.model.json.JSONModel({
              results: aPData,
            });
            oAttendanceModel.setSizeLimit(25000);

            // Set models to the view (or core, depending on your use case)
            this.getView().setModel(oAttendanceModel, "AWOPAttendanceModel");
            that._pDialog.setBusy(false);
          }.bind(this),
          error: function (oError) {
            that._pDialog.setBusy(false);
            console.error("Error fetching OData:", oError);
          },
        });
      },
      onSavePress: function (oEvent) {
        //Validation for absense and attendance input fields
        var oTable = this.getView().byId("idTableAutoAWOP");
        var aItems = oTable.getItems();
        var oTableModel = this.getView().getModel("AutoAWOPModel");
        var bHasError = false;
        aItems.forEach(function (oItem, iRow) {
          var aCells = oItem.getCells();
          // Check what these cells really are
          // console.log("Row", i, "Cells:", aCells);
          var oL2001Input = aCells[8]; // Assuming 1st column is L2001
          var oL2002Input = aCells[9]; // Assuming 2nd column is L2002
          var oL2003Input = aCells[10];

          if (
            !(oL2001Input instanceof sap.m.Input) ||
            !(oL2002Input instanceof sap.m.Input)
          ) {
            // console.warn("Row " + iRow + ": one or both inputs missing. skipping validation.");
            return;
          }
          // If oL2001Input is not an Input control, log type
          var sL2001 = oL2001Input.getValue().trim();
          var sL2002 = oL2002Input.getValue().trim();
          var sL2003 = oL2003Input.getValue().trim();

          oL2001Input.setValueState("None");
          oL2002Input.setValueState("None");
          oL2003Input.setValueState("None");
          if (sL2001 && sL2002) {
            oL2001Input.setValueState("Error");
            oL2002Input.setValueState("Error");
            oL2001Input.setValueStateText("Only one field should be filled");
            oL2002Input.setValueStateText("Only one field should be filled");
            bHasError = true;
          }

          if((sL2001 || sL2002) && !sL2003){
             oL2003Input.setValueState("Error");
             oL2003Input.setValueStateText("Reason field mandatory.");
             bHasError = true;
          }

          if( (!sL2001 && !sL2002) && sL2003){
             oL2001Input.setValueState("Error");
             oL2001Input.setValueStateText("Please enter atleast one Type.");
             bHasError = true;
          }
        });
        if (bHasError) {
          sap.m.MessageBox.error("Please fix the errors before saving.");
        } else {
          this._performSaveLogic(); // Your real save logic
        }
      },
      _performSaveLogic: function () {
        //End logic
        this.getView().setBusy(true);
        let that = this,
          oModel = this.getView().getModel("AutoAWOPModel"),
          oCurrentData = oModel.getData(),
          oModel_old = this.getView().getModel("AutoAWOPModel_Old"),
          oOldData = oModel_old.getData();
        //oBackEndFormatData = this.fnGetDataGroupedByPernr(oOldData, oCurrentData),
        var aDeltaData = this.findDeltaRecords(oOldData, oCurrentData);
        if (this._bRecordChange === true) {
          var aFinalData = this.groupByPr(aDeltaData);
          this.fnPostAllData(
            this.getView().getModel(),
            "/Standy_headerSet",
            aFinalData
          )
            .then(function (oResponse) {
              that.getView().setBusy(false);
              if (that._cntError === 0) {
                sap.ui.getCore().getMessageManager().removeAllMessages();
                that.byId("idErrorMessage").setVisible(false);
                oModel_old.setData(JSON.parse(JSON.stringify(oCurrentData)));
                //console.log(oResponse);
                MessageBox.success("The data has been successfully saved", {
                  icon: MessageBox.Icon.SUCCESS,
                  onClose: function (oAction) {
                    // if (!that._ErrorFound) {
                    let oRouter = sap.ui.core.UIComponent.getRouterFor(that);
                    oRouter.navTo("TargetEmployeeList");
                    // }
                  },
                });
              }
            })
            .catch(function (oError) {
              console.log(oError);
              that.getView().setBusy(false);
            });
        } else {
          MessageBox.information("No changes have been made to the data");
          that.getView().setBusy(false);
        }
      },
      findDeltaRecords: function (original, modified) {
        let that = this,
          delta = [];

        // Create a map of original records using Pr and Dt (converted to ISO string)
        let originalMap = new Map();
        original.forEach((item) => {
          let key = `${item.Pernr}-${new Date(item.Begda).toISOString()}`;
          originalMap.set(key, item);
        });

        // Compare each item in modified array
        this._bRecordChange = false;
        modified.forEach((modItem) => {
          const key = `${modItem.Pernr}-${new Date(
            modItem.Begda
          ).toISOString()}`;
          const origItem = originalMap.get(key);
          if (
            origItem &&
            (origItem.L2001 !== modItem.L2001 ||
              origItem.L2002 !== modItem.L2002 ||
              origItem.Reason !== modItem.Reason)
          ) {
            delta.push(modItem);
            that._bRecordChange = true;
          }
        });
        return delta;
      },
      groupByPr: function (deltaRecords) {
        const groupedMap = new Map();
        deltaRecords.forEach((record) => {
          const pr = record.Pernr;
          // Initialize group if not exists
          if (!groupedMap.has(pr)) {
            groupedMap.set(pr, []);
          }
          // Decide which field to send
          let entry = {
            Pernr: pr,
            Begda: new Date(record.Begda),
            UserOpt: "AO",
            Reason: record.Reason,
          };
          // Choose only one field based on logic
          if (record.L2001 && !record.L2002) {
            entry.L2001 = record.L2001;
          } else if (record.L2002 && !record.L2001) {
            entry.L2002 = record.L2002;
          } else {
            // Log and skip if both or none filled
            console.warn(
              `Skipping Pernr ${pr}: Invalid or both L2001 & L2002 filled.`
            );
            return; // 🔴 Do not push this record
          }
          // Push clean record to group
          groupedMap.get(pr).push(entry);
        });
        // Convert Map to array expected by backend
        const aFinalData = Array.from(groupedMap.entries()).map(
          ([pr, records]) => ({
            Pernr: pr,
            Mode: "AB",
            Ltype: "AO",
            Leave_OPSet01: records,
          })
        );
        return aFinalData;
      },
      fnPostAllData: function postAllAndWait(
        oModel,
        sEntitySetPath,
        payloadArray
      ) {
        var that = this;
        this._cntError = 0;
        this._ErrorFound = false;
        return new Promise(function (resolve, reject) {
          oModel.refreshSecurityToken(
            function () {
              const postPromises = payloadArray.map(function (payload) {
                return new Promise(function (innerResolve, innerReject) {
                  oModel.create(sEntitySetPath, payload, {
                    success: function (data, Response) {
                      var resultMessages = data?.Leave_OPSet01?.results || [];
                      for (var i = 0; i < resultMessages.length; i++) {
                        var msg = resultMessages[i];
                        var oMessage = new sap.ui.core.message.Message({
                          message: msg?.MessageText || "No message",
                          type:
                            msg?.MessageType === "E"
                              ? sap.ui.core.MessageType.Error
                              : sap.ui.core.MessageType.Success,
                          target: "/Dummy",
                          processor: that.getView().getModel(),
                        });
                        that._oMessageManager.addMessages(oMessage);
                        if (msg?.MessageType === "E") {
                          that._cntError++;
                          that._ErrorFound = true;
                        }
                      }
                      innerResolve();
                    },
                    error: function (err) {
                      that._cntError++;
                      that._ErrorFound = true;
                      innerReject(err);
                    },
                  });
                });
              });
              // 🔁 FIX: Handle all promises and finally resolve outer Promise
              Promise.allSettled(postPromises)
                .then(function () {
                  if (that._cntError === 0) {
                    that.byId("idErrorMessage").setType("Success");
                  } else {
                    that.byId("idErrorMessage").setType("Critical");
                  }
                  resolve();
                })
                .catch(function (err) {
                  // Shouldn't reach here usually with allSettled, but added as safety
                  reject(err);
                });
            },
            function (oError) {
              console.error("CSRF Token fetch failed:", oError);
              reject(oError);
            },
            true
          );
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
      onAttTableSelectionChange: function (oEvent) {
        var that = this;
        let oSelectedItem = oEvent.getParameter("listItem"),
          oContext = oSelectedItem.getBindingContext("AWOPAttendanceModel"),
          oSelectedData = oContext.getObject();
        var oModel = this.getView().getModel("AutoAWOPModel");
        oModel.setProperty(this.selectedAttValueHelpPath, oSelectedData.Subty);
        // 4. Close dialog
        that._pDialog.close();
      },
      onAbbTableSelectionChange: function (oEvent) {
        var that = this;
        let oSelectedItem = oEvent.getParameter("listItem"),
          oContext = oSelectedItem.getBindingContext("AWOPAbsenseModel"),
          oSelectedData = oContext.getObject();
        var oModel = this.getView().getModel("AutoAWOPModel");
        oModel.setProperty(this.selectedAbbValueHelpPath, oSelectedData.Subty);
        // 4. Close dialog
        this._aDialog.close();
      },
      onCloseaDialog: function (oEvent) {
        this._aDialog.close();
      },
      onClosepDialog: function (oEvent) {
        this._pDialog.close();
      },
      formatDate: function (oDate) {
        if (!oDate) return "";
        return sap.ui.core.format.DateFormat.getDateInstance({
          pattern: "dd.MM.yyyy",
        }).format(new Date(oDate));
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
            var tableModel = that.getView().getModel("AutoAWOPModel");
            var tableData = tableModel.getData();
            var dataInp = $(this).prop("name");
            var arrDataInp = dataInp.split("#@");
            var dataPernr = arrDataInp[1];
            var dataDate = arrDataInp[2];
            if (arrDataInp[0].indexOf("inpAWOP") > -1) {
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
                  let dataColumToCopy = arrDataInp[0].replace("inpAWOP", "");
                  for (var j = 0; j < arrObjKeys.length; j++) {
                    if (arrObjKeys[j] == dataColumToCopy) {
                      tableData[i][arrObjKeys[j]] = draggedValue;
                      tableModel.setData(tableData);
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

      onBackPress: function (oEvent) {
        this.byId("idTableAutoAWOP").destroyColumns();
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        this.byId("dpFromDate").setValue("");
        this.byId("dpToDate").setValue("");
        oRouter.navTo("TargetEmployeeList");
        sap.ui.getCore().getMessageManager().removeAllMessages();
      },
      onCloseDialog: function (oEvent) {
        this._pDialog.close();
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
      formatDate: function (oDate) {
        if (!oDate) return "";
        return sap.ui.core.format.DateFormat.getDateInstance({
          pattern: "dd.MM.yyyy",
        }).format(new Date(oDate));
      },
    });
  }
);
