sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment",
    "sap/ui/core/message/Message",
    "sap/ui/core/library",
    "sap/m/Input",
    "sap/m/Table",
    "sap/m/Column",
    "sap/m/Text",
    "sap/m/ColumnListItem",
    "sap/ui/model/json/JSONModel",
    "sap/m/Title",
    "sap/m/Toolbar",
  ],
  function (
    Controller,
    Filter,
    FilterOperator,
    MessageBox,
    Fragment,
    Message,
    library,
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

    return Controller.extend("ptmwmassaction.controller.AutoShortTime", {
      /**
       * @override
       * @returns {void|undefined}
       */
      onInit: function () {
        this._oMessageManager = sap.ui.getCore().getMessageManager();
        var oMessageModel = this._oMessageManager.getMessageModel();
        this.getView().setModel(oMessageModel, "message");
      
        var largeAutoShortModel = new JSONModel();
        largeAutoShortModel.setData({
            ReasonCol: "Reason",
            AutoShortTypeCol: "L2001",
          });
        largeAutoShortModel.setSizeLimit(25000);
        this.getView().setModel(largeAutoShortModel, "AutoShortColumnModel");


        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        oRouter
          .getRoute("TargetAutoShortTime")
          .attachPatternMatched(this._onRouteMatched, this);
      },
      /**
       * @override
       * @returns {void|undefined}
       */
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
            var tableModel = that.getView().getModel("AutoSTModel");
            var tableData = tableModel.getData().modelData;
            var dataInp = $(this).prop("name");
            var arrDataInp = dataInp.split("#@");
            var dataPernr = arrDataInp[1];
            var dataDate = arrDataInp[2];
            if (arrDataInp[0].indexOf("inpAUTOSHORT") > -1) {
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
                  let dataColumToCopy = arrDataInp[0].replace(
                    "inpAUTOSHORT",
                    ""
                  );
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

      onBackPress: function (evt) {
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        this.byId("dpFromDate").setValue("");
        this.byId("dpToDate").setValue("");
        oRouter.navTo("TargetEmployeeList");
        sap.ui.getCore().getMessageManager().removeAllMessages();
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
                new Filter("Mode", FilterOperator.EQ, "AB"),
                new Filter("Ltype", FilterOperator.EQ, "ST"),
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
      mergeArraysByKeyIgnoreLeadingZeros: function (
        targetArray,
        sourceArray,
        keyField,
        fieldsToCopy
      ) {
        // Helper to strip leading zeros
        const normalizeKey = (key) => key?.toString().replace(/^0+/, "");
        // Build lookup map from normalized keys in sourceArray
        const sourceMap = sourceArray.reduce((map, item) => {
          const normKey = normalizeKey(item[keyField]);
          map[normKey] = item;
          return map;
        }, {});
        // Merge fields into targetArray
        targetArray.forEach((targetItem) => {
          let normKey = normalizeKey(targetItem[keyField]);
          let sourceItem = sourceMap[normKey];
          if (sourceItem) {
            fieldsToCopy.forEach((field) => {
              targetItem[field] = sourceItem[field];
            });
          }
        });
        return targetArray;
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
      onSavePress: function (oEvent) {
        this.getView().setBusy(true);
        var oTable = this.getView().byId("AutoSTTable");

        let that = this,
          oModel = this.getView().getModel("AutoSTModel"),
          oCurrentData = oModel.getData(),
          oModel_old = this.getView().getModel("AutoSTModel_Old"),
          oOldData = oModel_old.getData();

        var aItems = oTable.getItems();

        var bHasError = false;
        aItems.forEach(function (oItem, iRow) {
          var aCells = oItem.getCells();

          var oL2002Input = aCells[9]; //Absence Type
          var oL2003Input = aCells[10]; // Reason

          if (
            !(oL2002Input instanceof sap.m.Input) ||
            !(oL2003Input instanceof sap.m.Input)
          ) {
            return;
          }

          var sL2002 = oL2002Input.getValue().trim();
          var sL2003 = oL2003Input.getValue().trim();

          oL2002Input.setValueState("None");
          oL2003Input.setValueState("None");
        
          if (sL2002 && !sL2003) {
            oL2003Input.setValueState("Error");
            oL2003Input.setValueStateText("Reason field mandatory.");
            bHasError = true;
          }

          if (!sL2002 && sL2003) {
            oL2002Input.setValueState("Error");
            oL2002Input.setValueStateText("Please enter value.");
            bHasError = true;
          }
        });
        if (bHasError) {
          sap.m.MessageBox.error("Please fix the errors before saving.");
          that.getView().setBusy(false);
          return;
        } 

        let aDeltaData = this.findDeltaRecords(oOldData, oCurrentData);

        if (this._bRecordChange === true) {
          var aFinalData = this.groupByPr(aDeltaData);
          this.fnPostAllData(
            this.getView().getModel(),
            "/Standy_headerSet",
            aFinalData
          )
            .then(function (oResponse) {
              that.getView().setBusy(false);
              //console.log(oResponse);
              if (that._cntError === 0) {
                sap.ui.getCore().getMessageManager().removeAllMessages();
                that.byId("idErrorMessagesSch").setVisible(false);
                oModel_old.setData(JSON.parse(JSON.stringify(oCurrentData)));
                MessageBox.success("The data has been successfully saved", {
                  icon: MessageBox.Icon.SUCCESS,
                  onClose: function (oAction) {
                    //if (!that._ErrorFound) {
                    let oRouter = sap.ui.core.UIComponent.getRouterFor(that);
                    oRouter.navTo("TargetEmployeeList");
                    //}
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
        modified.modelData.forEach((modItem) => {
          const key = `${modItem.Pernr}-${new Date(
            modItem.Begda
          ).toISOString()}`;
          const origItem = originalMap.get(key);
          if (origItem) {
            // Check if Or or Rn changed  Or
            if (
              origItem.L2001 !== modItem.L2001 ||
              origItem.Reason !== modItem.Reason
            ) {
              //if (origItem.L2001 !== modItem.L2001) {
              delta.push(modItem);
              that._bRecordChange = true;
            }
          }
        });
        return delta;
      },
      groupByPr: function (deltaRecords) {
        const groupedMap = new Map();
        deltaRecords.forEach((record) => {
          const pr = record.Pernr;
          if (!groupedMap.has(pr)) {
            groupedMap.set(pr, []);
          }
          groupedMap.get(pr).push({
            Pernr: pr,
            Begda: new Date(record.Begda),
            UserOpt: "ST",
            L2001: record.L2001,
            Reason: record.Reason,
          });
        });

        // Convert to desired structure
        const aFinalData = Array.from(groupedMap.entries()).map(
          ([pr, records]) => ({
            Pernr: pr,
            Mode: "AB",
            Ltype: "ST",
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
        const postPromises = payloadArray.map((payload) => {
          return new Promise((resolve, reject) => {
            oModel.create(sEntitySetPath, payload, {
              success: function (data, response) {
                resolve(data);
                var resultMessages = data?.Leave_OPSet01?.results;
                for (var i = 0; i < resultMessages.length; i++) {
                  if (resultMessages[i]?.MessageType === "E") {
                    that._cntError++;
                    var oMessage = new Message({
                      message: resultMessages[i]?.MessageText,
                      type: sap.ui.core.MessageType.Error,
                      target: "/Dummy",
                      processor: that.getView().getModel(),
                      icon: "sap-icon://error",
                    });
                    that._oMessageManager.addMessages(oMessage);
                    that._ErrorFound = true;
                  } else {
                    if (resultMessages[i]?.MessageType === "S") {
                      //const date = resultMessages[0].Date;
                      // Format to dd.MM.yyyy
                      // var day = String(date.getDate()).padStart(2, '0'),
                      // 	month = String(date.getMonth() + 1).padStart(2, '0'), // Month is zero-based
                      // 	year = date.getFullYear(),
                      // 	formattedDate = `${day}.${month}.${year}`;
                      var oMessage = new Message({
                        message: resultMessages[i]?.MessageText, // " + resultMessages[i].Pernr + " on " + formattedDate, //resultMessages[i]?.MessageText,
                        type: sap.ui.core.MessageType.Success,
                        target: "/Dummy",
                        processor: that.getView().getModel(),
                      });
                      that._oMessageManager.addMessages(oMessage);
                      that._ErrorFound = false;
                    }
                  }
                }
                if (that._cntError === 0) {
                  that.byId("idErrorMessagesSch").setType("Success");
                } else {
                  that.byId("idErrorMessagesSch").setType("Critical");
                }
              },
              error: function (err) {
                reject(err);
              },
            });
          });
        });
        return Promise.all(postPromises);
      },
      getTimeZoneFreeDate: function (dateString) {
        const dateObj = new Date(dateString);
        const tzoffset = dateObj.getTimezoneOffset() * 60000; //offset in milliseconds
        const withoutTimezone = new Date(dateObj.valueOf() - tzoffset);
        return withoutTimezone;
      },
      onSearchActionTable: function (oEvent) {
        this._onRouteMatched(oEvent);
      },
      _onRouteMatched: function (oEvent) {
        window.onpopstate = () => {
          const oFromDate = this.getView().byId("dpFromDate"),
            oToDate = this.getView().byId("dpToDate");
          if (oFromDate) oFromDate.setValue("");
          if (oToDate) oToDate.setValue("");
        };
        this.getView().setBusy(true);
        //this.byId("tableContainer").destroy();
        let that = this;

        this._oMessageManager = sap.ui.getCore().getMessageManager();
        let oMessageModel = this._oMessageManager.getMessageModel();
        this.getView().setModel(oMessageModel, "message");
        this.byId("idErrorMessagesSch").setVisible(false);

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

          const oDatePicker1 = this.byId("dpFromDate");
          const oDatePicker2 = this.byId("dpToDate");

          oDatePicker1.setDateValue(oFirstDay);
          oDatePicker2.setDateValue(oLastDay);

          dtStartDate = oDatePicker1.getDateValue(); // this.byId("dpFromDate").getValue();
          dtEndDate = oDatePicker2.getDateValue(); //this.byId("dpToDate").getValue();
        }

        let aKeys = [],
          oModel = this.getOwnerComponent().getModel("EmpModel"),
          aData = oModel.getData();

        for (let i = 0; i < aData.length; i++) {
          let oKey = aData[i].Pernr;
          aKeys.push(oKey);
        }
        const sEntitySetPath = "/Standy_headerSet"; // Path as in metadata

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
              if (!aOPSetData.length) return;

              let aTempFinalData = JSON.parse(
                JSON.stringify(aOPSetData[0].results)
              );
              aTempFinalData.forEach(function (dataObj) {
                dataObj.EmplName =
                  oResultsData[0].Vorna + " " + oResultsData[0].Nachn;
                dataObj.Orgeh = oResultsData[0].Orgeh;
                dataObj.Plans = oResultsData[0].Plans;

                aFinalData.push(dataObj);
              });
            });
            console.log("All entities loaded:", aFinalData);

            let oAutoSTModel = new sap.ui.model.json.JSONModel(aFinalData);
            oAutoSTModel.setSizeLimit(25000);
            this.getView().setModel(oAutoSTModel, "AutoSTModel");
            let aFinalDataCopy = JSON.parse(JSON.stringify(aFinalData)),
              oAutoSTModel_Old = new sap.ui.model.json.JSONModel(
                aFinalDataCopy
              );
            oAutoSTModel_Old.setSizeLimit(25000);

            this.getView().setModel(oAutoSTModel_Old, "AutoSTModel_Old");
            this.getView().setBusy(false);

            const oView = this.getView();
            let oAutoSTModel1 = oView.getModel("AutoSTModel");
            oAutoSTModel1.setData({ modelData: aFinalData });

            const oTable = this.byId("AutoSTTable");
            if (oTable) {
              oTable.destroy();
            }

            //var sHeaderText = "Auto Short Time (" + aFinalData.length + ")";

            var oTitle = new Title({
              text: "Auto Short Time (" + aFinalData.length + ")",
              level: "H2",
            }).addStyleClass("tableTitleText");

            var oTableST = new Table(this.createId("AutoSTTable"), {
              inset: false,
              growing: true,
              //headerText: sHeaderText,
              noDataText: "No records found. Please adjust your filters.",
              fixedLayout: true,
              headerToolbar: new Toolbar({
                content: [oTitle],
              }),
              columns: [
                new Column({
                  width: "8em",
                  header: new Text({ text: "Employee No" }),
                }),
                new Column({
                  width: "13em",
                  header: new Text({ text: "Employee Name" }),
                }),
                new Column({
                  width: "6em",
                  header: new Text({ text: "Org. Unit" }),
                }),
                new Column({
                  width: "6em",
                  header: new Text({ text: "Position" }),
                }),
                new Column({
                  width: "7em",
                  header: new Text({ text: "Date" }),
                }),
                new Column({
                  width: "9em",
                  header: new Text({
                    text: "Planned Working Time",
                    wrapping: true,
                  }),
                }),
                new Column({
                  width: "7em",
                  header: new Text({ text: "Absence Start" }),
                }),
                new Column({
                  width: "6em",
                  header: new Text({ text: "Absence End" }),
                }),
                new Column({
                  width: "7em",
                  header: new Text({ text: "Automatic Short Time" }),
                }),
                new Column({
                  width: "7em",
                  header: new Text({ text: "Absence Type" }),
                }),
                new Column({
                  header: new Text({ text: "Reason" }),
                  width: "10em",
                }),
              ],
            });
            var oTemplate = new ColumnListItem({
              cells: [
                new Text({ text: "{AutoSTModel>Pernr}" }),
                new Text({ text: "{AutoSTModel>EmplName}" }),
                new Text({ text: "{AutoSTModel>Orgeh}" }),
                new Text({ text: "{AutoSTModel>Plans}" }),
                new Text({
                  text: {
                    path: "AutoSTModel>Begda",
                    formatter: this.formatDate,
                  },
                }),
                new Text({ text: "{AutoSTModel>Pws}" }),
                new Text({ text: "{AutoSTModel>Beguz}" }),
                new Text({ text: "{AutoSTModel>Enduz}" }),
                new Text({ text: "{AutoSTModel>Ltype}" }),
                new Input({
                  value: "{AutoSTModel>L2001}",
                  showValueHelp: true,
                  valueHelpRequest: this.onValueHelpRequest.bind(this),
                  name: {
                    parts: [
                      "AutoShortColumnModel>/AutoShortTypeCol",
                      "AutoSTModel>Pernr",
                      "AutoSTModel>Begda",
                    ],
                    formatter: this.generateName.bind(this),
                  },
                }),
                new Input({
                  value: "{AutoSTModel>Reason}",
                  name: {
                    parts: [
                      "AutoShortColumnModel>/ReasonCol",
                      "AutoSTModel>Pernr",
                      "AutoSTModel>Begda",
                    ],
                    formatter: this.generateName.bind(this),
                  },
                }),
              ],
            });

            // Bind items to the table
            oTableST.bindItems({
              path: "AutoSTModel>/modelData",
              template: oTemplate,
            });

            // Add table to a container in the view
            oView.byId("tableContainer").addItem(oTableST);
            oTableST.setVisibleRowCount(7);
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
        return "inpAUTOSHORT" + colName + "#@" + pernrValue + "#@" + dateValue;
      },
      onValueHelpRequest: function (oEvent) {
        let that = this;
        let oSource = oEvent.getSource(),
          oContext = oSource.getBindingContext("AutoSTModel"),
          sPath = oContext.getPath();

        if (!this._pDialog) {
          Fragment.load({
            name: "ptmwmassaction.view.AbsenceType", // Without .fragment.xml
            controller: that,
          }).then(
            function (oDialog) {
              that._pDialog = oDialog;
              that.getView().addDependent(oDialog);
              oDialog.open();
              oDialog.setBusy(true);
            }.bind(this)
          );
        } else {
          that._pDialog.setBusy(true);
          that._pDialog.open();
        }
        this.selectedValueHelpPath = sPath + "/" + "L2001";

        // var sValue = oEvent.getParameter("value");
        // var oFilter = new sap.ui.model.Filter([
        // 		new Filter("Pernr", FilterOperator.EQ, oContext.getObject().Pernr.replace(/^0+/, "")),
        // 		new Filter("LeaveType", FilterOperator.EQ, 'ST')
        // ], false); // false = OR logic

        // var oDialog = oEvent.getSource();
        // var oBinding =  oDialog.getBinding("items");
        // oBinding.filter([oFilter]);
        // this._oCurrentInputContext = oEvent.getSource().getBindingContext();

        // // Open the Value Help Dialog
        // if (!this._oValueHelpDialog) {
        // 	this._oValueHelpDialog = sap.ui.xmlfragment("ptmwmassaction.view.AbsenceType", this);
        // 	this.getView().addDependent(this._oValueHelpDialog);
        // }
        // this._oValueHelpDialog.open();

        let oModel = this.getView().getModel();
        oModel.read("/LeaveTextSet", {
          filters: [
            new Filter(
              "Pernr",
              FilterOperator.EQ,
              oContext.getObject().Pernr.replace(/^0+/, "")
            ),
            new Filter("LeaveType", FilterOperator.EQ, "ST"),
            new Filter(
              "Begda",
              FilterOperator.EQ,
              that.byId("dpFromDate").getValue()
            ),
            new Filter(
              "Endda",
              FilterOperator.EQ,
              that.byId("dpToDate").getValue()
            ),
          ],
          success: function (oData) {
            var oJSONModel = new sap.ui.model.json.JSONModel();
            oJSONModel.setData(oData);
            oJSONModel.setSizeLimit(25000);
            this.getView().setModel(oJSONModel, "AbsenceTypeData");
            that._pDialog.setBusy(false);
          }.bind(this),
          error: function (oError) {
            oDialog.setBusy(false);
            console.error("Error fetching OData:", oError);
          },
        });
      },
      onTableSelectionChange: function (oEvent) {
        let oSelectedItem = oEvent.getParameter("listItem"),
          oContext = oSelectedItem.getBindingContext("AbsenceTypeData"),
          oSelectedData = oContext.getObject(),
          oModel = this.getView().getModel("AutoSTModel");

        oModel.setProperty(this.selectedValueHelpPath, oSelectedData.Subty);
        this._pDialog.close();
      },
      onCloseDialog: function (oEvent) {
        this._pDialog.close();
      },
      formatDate: function (oDate) {
        if (!oDate) return "";
        return sap.ui.core.format.DateFormat.getDateInstance({
          pattern: "dd.MM.yyyy",
        }).format(new Date(oDate));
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
      onExit: function () {
        this.clearFilters(); // Clear filters when leaving the view
      },
    });
  }
);
