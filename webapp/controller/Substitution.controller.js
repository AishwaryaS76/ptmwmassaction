sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment",
    "sap/ui/core/message/Message",
    "sap/ui/core/library",
  ],
  function (
    Controller,
    Filter,
    FilterOperator,
    MessageBox,
    Fragment,
    Message,
    coreLibrary
  ) {
    "use strict";
    return Controller.extend("ptmwmassaction.controller.Substitution", {
      onInit: function () {
        this._oMessageManager = sap.ui.getCore().getMessageManager();
        var oMessageModel = this._oMessageManager.getMessageModel();
        this.getView().setModel(oMessageModel, "message");
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        this.byId("SubsTable").addStyleClass("customTableTitleColor");
        oRouter
          .getRoute("TargetSubstitution")
          .attachPatternMatched(this._onRouteMatched, this);
      },
      _onRouteMatched: function (oEvent) {
        let that = this;
        this.getView().setBusy(true);
        that._oMessageManager.removeAllMessages();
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
        let aKeys = [],
          oModel = this.getOwnerComponent().getModel("EmpModel");

        let aData = oModel.getData();
        for (let i = 0; i < aData.length; i++) {
          let oKey = aData[i].Pernr;
          aKeys.push(oKey);
        }
        const sEntitySetPath = "/Standy_headerSet"; // Path as in metadata

        //Standy_headerSet?$filter=Pernr eq '02202527'  and Begda eq datetime'2025-05-01T00:00:00'
        // and Endda eq datetime'2025-05-31T00:00:00'&$expand=St_OPSet01&$format=json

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
                  (item) => item.Substitute_OPSet01 || []
                );

              if (!aOPSetData.length) return;

              let aTempFinalData = JSON.parse(
                JSON.stringify(aOPSetData[0].results)
              );
              aTempFinalData.forEach(function (dataObj) {
                aFinalData.push(dataObj);
              });
            });

            aFinalData = this.mergeArraysByKeyIgnoreLeadingZeros(
              aFinalData,
              aData,
              "Pernr",
              ["EmplName"]
            );
            console.log("All entities loaded:", aFinalData);

            let loopDate = new Date(dtStartDate);
            const diffInMs = new Date(dtEndDate) - new Date(dtStartDate);
            const diffInDays = diffInMs / (1000 * 60 * 60 * 24);
            let fnFormatDate = function formatDate(date) {
              let month = String(date.getMonth() + 1).padStart(2, "0"),
                day = String(date.getDate()).padStart(2, "0"),
                year = date.getFullYear();
              return `${month}-${day}-${year}`;
            };
            let fnFindStdValueByDate = function findFirstDateByFieldValue(
              dataArray,
              matchField,
              matchValue,
              returnField,
              sPernr
            ) {
              let targetDate = matchValue.toISOString().split("T")[0]; // convert Date to 'yyyy-mm-dd'
              let match = dataArray.find((item) => {
                let itemDate = (item[matchField] || "").split("T")[0]; // extract 'yyyy-mm-dd' from ISO string
                return (
                  itemDate === targetDate &&
                  sPernr.replace(/^0+/, "") == item.Pernr.replace(/^0+/, "")
                );
              });
              if (returnField == "Tprog") {
                return match
                  ? match[returnField] + "#*" + match["SubsInd"]
                  : null;
              }
              return match ? match[returnField] : null;
            };
            let aFinalTransposedData = [];
            for (let index = 0; index < aData.length; index++) {
              let oTempSingleEmpData = {
                Pernr: aData[index].Pernr,
                EmplName: aData[index].EmplName,
              };

              if (oTempSingleEmpData.Pernr === aData[index].Pernr) {
                loopDate = new Date(dtStartDate);
              }
              while (
                loopDate.toISOString().split("T")[0] <=
                new Date(dtEndDate).toISOString().split("T")[0]
              ) {
                oTempSingleEmpData[fnFormatDate(loopDate) + "Value"] =
                  fnFindStdValueByDate(
                    aFinalData,
                    "Date",
                    loopDate,
                    "SubsValue",
                    aData[index].Pernr
                  );

                oTempSingleEmpData[fnFormatDate(loopDate)] =
                  fnFindStdValueByDate(
                    aFinalData,
                    "Date",
                    loopDate,
                    "Tprog",
                    aData[index].Pernr
                  );

                let nextDate = loopDate.setDate(loopDate.getDate() + 1);
                loopDate = new Date(nextDate);
              }
              aFinalTransposedData.push(oTempSingleEmpData);
            }
            let oSubsModel = new sap.ui.model.json.JSONModel(
              aFinalTransposedData
            );
            oSubsModel.setSizeLimit(25000);
            this.getView().setModel(oSubsModel, "SubsModel");

            let aFinalDataCopy = JSON.parse(
                JSON.stringify(aFinalTransposedData)
              ),
              oSubsModel_Old = new sap.ui.model.json.JSONModel(aFinalDataCopy);
              oSubsModel_Old.setSizeLimit(25000);

            this.getView().setModel(oSubsModel_Old, "SubsModel_Old");

            if (aFinalTransposedData.length === 0) return;

            let oTable = this.byId("SubsTable"),
              oTableCreationSampleData = aFinalTransposedData[0],
              aKeys = Object.keys(oTableCreationSampleData);

            //oTable.setVisibleRowCount(aFinalTransposedData.length);
            oTable.setVisibleRowCount(7);
            oTable.destroyColumns();
            oTable.setTitle(
              "Substitution (" + aFinalTransposedData.length + ")"
            );

            for (let tableIndex = 0; tableIndex < aKeys.length; tableIndex++) {
              let sKey = aKeys[tableIndex],
                oTableColumn;
              if (tableIndex > 1) {
                if (!sKey.includes("Value")) {
                  let sLabel1Text = new Date(sKey).toLocaleDateString("en-US", {
                    weekday: "short",
                  });
                  //let sLabel2Text = new Date(sKey).getDate().toString().length < 2 ? '0' + new Date(sKey).getDate() : new Date(sKey).getDate();
                  let sLabel2Text = new Date(sKey).getDate();
                  var that = this;
                  oTableColumn = new sap.ui.table.Column({
                    multiLabels: [
                      new sap.m.Label({ text: sLabel1Text }),
                      new sap.m.Label({ text: sLabel2Text }),
                    ],
                    hAlign: "Center",
                    template: new sap.m.Input({
                      value: "{SubsModel>" + sKey + "Value}",
                      name: "{SubsModel>EmplName}",
                      class: "myCustomClass",
                      id: "inp" + sKey.replace("-", "").replace("-", ""),
                      tooltip: "{SubsModel>" + sKey + "Value}",
                      placeholder: "{SubsModel>" + sKey + "}",
                      showValueHelp: true,
                      valueHelpRequest: function (oEvent) {
                        var oView = that.getView(),
                          oSource = oEvent.getSource(),
                          oContext = oSource.getBindingContext("SubsModel"),
                          sPath = oContext.getPath();
                        if (!that.byId("dialog")) {
                          sap.ui.core.Fragment.load({
                            id: oView.getId(),
                            name: "ptmwmassaction.view.WorkSchedule",
                            controller: that,
                          }).then(function (oDialog) {
                            oView.addDependent(oDialog);
                            oDialog.open();
                            oDialog.setBusy(true);
                            that.loadFilterData(
                              oContext.getObject().Pernr,
                              dtStartDate,
                              dtEndDate,
                              oDialog
                            );
                          });
                        } else {
                          that.byId("dialog").open();
                          that.byId("dialog").setBusy(true);
                          that.loadFilterData(
                            oContext.getObject().Pernr,
                            dtStartDate,
                            dtStartDate,
                            that.byId("dialog")
                          );
                        }
                        that.selectedValueHelpPath = sPath + "/" + sKey;
                      },
                      width: "8rem",
                    }),
                    minWidth: 140, // important
                    autoResizable: true,
                    resizable: true,
                  });
                }
              } else {
                let oStaticField = {
                  Pernr: "Employee No",
                  EmplName: "Employee Name",
                };
                let sLabelText = oStaticField[sKey];

                oTableColumn = new sap.ui.table.Column({
                  label: new sap.m.Label({ text: sLabelText }),
                  template: new sap.m.Text({
                    text: "{SubsModel>" + sKey + "}",
                    data: sKey,
                  }),
                  width: sLabelText === "Employee No" ? "7rem" : "15rem",
                });
              }
              oTable.addColumn(oTableColumn);
              if (tableIndex < 2) this._applyGrayClass(oTable);

              oTable.setWidth("auto");
              sap.ui.getCore().applyChanges();
              setTimeout(function () {
                oTable.setFixedColumnCount(2); // Freeze first 2 columns only after rendering
              }, 200);
              this.getView().setBusy(false);
            }

            setTimeout(function () {
              var iRowCount = oTable.getBinding("rows").getLength();
              var aColumns = oTable.getColumns();

              for (var i = 0; i < iRowCount; i++) {
                aColumns.forEach(function (oColumn, j) {
                  try {
                    var oCell = oTable.getCellControl(i, j);
                    if (oCell && oCell.isA("sap.m.InputBase")) {
                      //oCell.setEditable(false);
                      let subsIndicator = oCell.getPlaceholder().split("#*")[1];
                      console.log(subsIndicator);
                      if (subsIndicator == "true") {
                        oCell.setValueState(sap.ui.core.ValueState.Warning);
                        oCell.setShowValueStateMessage(false);
                        oCell.addStyleClass("non-editable-cell");
                      }
                    }
                  } catch (e) {
                    // Handle error or skip
                  }
                });
              }
            }, 1000);
          })
          .catch((err) => {
            console.error("Error fetching entities:", err);
            this.getView().setBusy(false);
          });
      },
      _applyGrayClass: function (oTable) {
        oTable.getColumns().forEach(function (oColumn) {
          // Apply a custom class to each cell in the frozen columns
          oColumn.getTemplate().addStyleClass("frozenColumnGray");
          oColumn.getLabel().addStyleClass("columnHeaderBold");
        });
      },
      getTimeZoneFreeDate: function (dateString) {
        const dateObj = new Date(dateString);
        const tzoffset = dateObj.getTimezoneOffset() * 60000; //offset in milliseconds
        const withoutTimezone = new Date(dateObj.valueOf() - tzoffset);
        return withoutTimezone;
      },
      onSearchActionTable: function () {
        this._onRouteMatched();
      },
      onDateFromChange: function (oEvent) {
        let oDateFromPicker = this.byId("dpFromDate");
        //   oDateToPicker = this.byId("dpToDate");

        // // Get the selected date
        // let oSelectedDate = oDateFromPicker.getDateValue();

        // if (oSelectedDate) {
        //   // Enable the dateTo picker
        //   oDateToPicker.setEnabled(true);

        //   // Create min and max dates
        //   let oMinDate = new Date(oSelectedDate);
        //   let oMaxDate = new Date(oSelectedDate);
        //   oMaxDate.setDate(oMaxDate.getDate() + 6); // 7 days after selected date

        //   // Set constraints
        //   oDateToPicker.setMinDate(oMinDate);
        //   oDateToPicker.setMaxDate(oMaxDate);

        //   // Reset any existing value that might be outside the new range
        //   let oCurrentToDate = oDateToPicker.getDateValue();
        //   if (
        //     oCurrentToDate &&
        //     (oCurrentToDate < oMinDate || oCurrentToDate > oMaxDate)
        //   ) {
        //     oDateToPicker.setDateValue(null);
        //   }
        // } else {
        //   // If dateFrom is cleared, disable dateTo
        //   oDateToPicker.setEnabled(false);
        //   oDateToPicker.setDateValue(null);
        // }
      },
      onAfterRendering: function () {
        let draggedValue = "",
          draggedKeyValue = "",
          isDragging = false,
          isMouseDown = false;

        $(document).on("mousedown", ".sapMInputBaseInner", function () {
          isDragging = true;
          draggedValue = $(this).val();
          draggedKeyValue = $(this).prop("placeholder");
        });
        $(document).on("mousemove", ".sapMInputBaseInner", function (event) {
          event.preventDefault();
          if (isDragging) {
            let tableModel = that.getView().getModel("SubsModel"),
              tableData = tableModel.getData();
            if ($(this).prop("id").indexOf("inp") > -1) {
              $(this).val(draggedValue);
              $(this).prop("placeholder", draggedKeyValue);

              let dataPernr = $(this).prop("name"),
                dataDate = $(this).prop("id");
              dataDate = dataDate.split("-")[0].replace("inp", "");
              for (let i = 0; i < tableData.length; i++) {
                if (tableData[i].EmplName == dataPernr) {
                  let arrObjKeys = Object.keys(tableData[i]);
                  for (let j = 0; j < arrObjKeys.length; j++) {
                    if (
                      arrObjKeys[j].replace("-", "").replace("-", "") ==
                      dataDate
                    ) {
                      tableData[i][arrObjKeys[j]] = draggedKeyValue;
                      tableData[i][arrObjKeys[j] + "Value"] = draggedValue;
                      break;
                    }
                  }
                  break;
                }
              }
              tableModel.setData(tableData);
            }
          }
        });
        var that = this;
        $(document).on("mouseup", ".sapMInputBaseInner", function () {
          isDragging = false;
        });
        $(document).mouseup(function () {
          isDragging = false;
        });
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
                new Filter("Mode", FilterOperator.EQ, "SU"),
                new Filter("Begda", FilterOperator.EQ, dateFrom),
                new Filter("Endda", FilterOperator.EQ, dateTo),
              ],
              urlParameters: {
                $expand: "Substitute_OPSet01",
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
      loadFilterData: function (sPernr, sStartDate, sEndDate, oDialog) {
        var that = this,
          oModel = this.getView().getModel();
        oModel.read("/WorkScheduleSet", {
          filters: [
            new Filter("Pernr", FilterOperator.EQ, sPernr.replace(/^0+/, "")),
            new Filter("Date", FilterOperator.EQ, sStartDate),
            new Filter("Endda", FilterOperator.EQ, sEndDate),
          ],
          success: function (oData) {
            var oJSONModel = new sap.ui.model.json.JSONModel();
            oJSONModel.setData(oData);
            oJSONModel.setSizeLimit(25000);
            this.getView().setModel(oJSONModel, "WorkScheduleData");
            oDialog.setBusy(false);
          }.bind(this),
          error: function (oError) {
            oDialog.setBusy(false);
            console.error("Error fetching OData:", oError);
          },
        });
      },
      onTableSelectionChange: function (oEvent) {
        let oSelectedItem = oEvent.getParameter("listItem"),
          oContext = oSelectedItem.getBindingContext("WorkScheduleData"),
          oSelectedData = oContext.getObject(),
          oModel = this.getView().getModel("SubsModel");
        
        oModel.setProperty(
          this.selectedValueHelpPath + "Value",
          oSelectedData.SubsValue
        );
        oModel.setProperty(this.selectedValueHelpPath, oSelectedData.Tprog+'#*true');
        this.byId("dialog").close();
      },
      onSavePress: function (oEvent) {
        this.getView().setBusy(true);
        var that = this;
        sap.ui.getCore().getMessageManager().removeAllMessages();
        let oModel = this.getView().getModel("SubsModel"),
          oCurrentData = oModel.getData();
        let isNotValid = false;

        for (let v = 0; v < oCurrentData.length; v++) {
          let arrDataCheck = Object.values(oCurrentData[v]);
          that._ErrorFound = that.validateConsecutiveData(arrDataCheck, 7);
          if (that._ErrorFound) {
            isNotValid = true;
            var oMessage = new Message({
              message:
                "More than 7 consecutive Substitution values not allowed for Pernr " +
                arrDataCheck[0],
              type: coreLibrary.MessageType.Error,
              target: "/Dummy",
              processor: that.getView().getModel(),
            });
            that._oMessageManager.addMessages(oMessage);
            that.getView().setBusy(false);
          }

          if (isNotValid) {
            continue;
          }
        }

        if (isNotValid) {
          return;
        }
        

        let oModel_old = this.getView().getModel("SubsModel_Old"),
          oOldData = oModel_old.getData(),
          oBackEndFormatData = this.fnGetDataGroupedByPernr(
            oOldData,
            oCurrentData
          );

        this.fnPostAllData(
          this.getView().getModel(),
          "/Standy_headerSet",
          oBackEndFormatData
        )
          .then(function (oResponse) {
            console.log(oResponse);
            that.getView().setBusy(false);
            //for (var i = 0; i < oResponse.length; i++) {
            // if (oResponse[i].Substitute_OPSet01.results[0].MessageType !== "E") {
            if (that._cntError === 0) {
              sap.ui.getCore().getMessageManager().removeAllMessages();
              that.byId("idErrorMessagesSub").setVisible(false);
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
            //  }
            //  }
          })
          .catch(function (oError) {
            console.log(oError);
            that.getView().setBusy(false);
          });
        // console.log(oModel.getData());
      },
      validateConsecutiveData: function (aData, threshold) {
        console.log(aData);

        let count = 0;
        for (var i = 0; i < aData.length; i++) {
          if (i < 2) {
            continue;
          }
          if (i % 2 == 0) {
            continue;
          } else {
            let arr = aData[i].split("#*");
            let subsIndicator = "";
            if (arr.length > 1) {
              subsIndicator = arr[1];
            }
            if (subsIndicator == "true") {
              count++;
              if (count > threshold) {
                return true; // Invalid: more than 7 consecutive subsititution
              }
            } else {
              count = 0; // reset count if not substituted
            }
          }
        }
        return false;
        // for (let val of aData) {
        //   let arr = val.split("#*");
        //   let subsIndicator = "";
        //   if (arr.length > 1) {
        //     subsIndicator = arr[1];
        //   }
        //   if (subsIndicator == "true") {
        //     count++;
        //     if (count > threshold) {
        //       return true; // Invalid: more than 7 consecutive subsititution
        //     }
        //   } else {
        //     count = 0; // reset count if not substituted
        //   }
        // }
        // return false;
      },

      fnGetDataGroupedByPernr: function getGroupedDeltaRecords(
        oldArray,
        newArray
      ) {
        const formatDateToBackend = (mmddyyyy) => {
          const [mm, dd, yyyy] = mmddyyyy.split("-");
          return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(
            2,
            "0"
          )}T00:00:00Z`;
        };
        const staticKeys = ["Pernr", "EmplName"];
        const groupedMap = new Map();
        var that = this;
        newArray.forEach((newItem) => {
          const oldItem = oldArray.find((old) =>
            staticKeys.every((k) => old[k] === newItem[k])
          );
          if (!oldItem) return;
          Object.keys(newItem).forEach((key) => {
            if (!staticKeys.includes(key) && !key.includes("Value")) {
              const oldVal = oldItem[key];
              const newVal = newItem[key];
              if (oldVal !== newVal) {
                const pr = newItem.Pernr;
                if (!groupedMap.has(pr)) {
                  groupedMap.set(pr, []);
                }
                groupedMap.get(pr).push({
                  Pernr: newItem.Pernr.replace(/^0+/, ""),
                  Date: that.getTimeZoneFreeDate(key),
                  Tprog: newVal.split("#*")[0],
                });
              }
            }
          });
        });

        // Convert map to desired structure
        const result = Array.from(groupedMap.entries()).map(
          ([pr, records]) => ({
            Pernr: pr.replace(/^0+/, ""),
            Mode: "SU",
            Substitute_OPSet01: records,
          })
        );

        return result;
      },
      transformData: function (inputArray) {
        return inputArray.map((entry) => {
          const pValue = entry.Pernr.replace(/^0+/, "");
          const resultArray = [];

          Object.keys(entry).forEach((key) => {
            if (key !== "Pernr" && key !== "EmplName") {
              const [mm, dd, yyyy] = key.split("-");
              resultArray.push({
                Pernr: pValue,
                Tprog: entry[key],
                Date: new Date(key),
              });
            }
          });
          return {
            Pernr: pValue,
            Substitute_OPSet01: {
              results: resultArray,
            },
          };
        });
      },
      fnPostAllData: function postAllAndWait(
        oModel,
        sEntitySetPath,
        payloadArray
      ) {
        var that = this;
        that._cntError = 0;
        const postPromises = payloadArray.map((payload) => {
          return new Promise((resolve, reject) => {
            oModel.create(sEntitySetPath, payload, {
              success: function (data, response) {
                resolve(data);
                var resultMessages = data?.Substitute_OPSet01?.results;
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
                    if (resultMessages[i]?.MessageType === "") {
                      const date = resultMessages[0].Date;
                      // Format to dd.MM.yyyy
                      var day = String(date.getDate()).padStart(2, "0"),
                        month = String(date.getMonth() + 1).padStart(2, "0"), // Month is zero-based
                        year = date.getFullYear(),
                        formattedDate = `${day}.${month}.${year}`;
                      var oMessage = new Message({
                        message:
                          "Data has been saved for " +
                          resultMessages[i].Pernr +
                          " on " +
                          formattedDate, //resultMessages[i]?.MessageText,
                        type: sap.ui.core.MessageType.Success,
                        target: "/Dummy",
                        processor: that.getView().getModel(),
                      });
                      that._oMessageManager.addMessages(oMessage);
                      that._ErrorFound = false;
                    }
                  }
                }
                if (this._cntError === 0) {
                  that.byId("idErrorMessagesSub").setType("Success");
                } else {
                  that.byId("idErrorMessagesSub").setType("Critical");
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
      onBackPress: function (evt) {
        this.byId("SubsTable").destroyColumns();
        this.byId("SubsTable").setTitle("Substitution (0)");
        this.getView().byId("dpFromDate").setValue("");
        this.getView().byId("dpToDate").setValue("");
        sap.ui.getCore().getMessageManager().removeAllMessages();
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        oRouter.navTo("TargetEmployeeList");
      },
      onCloseDialog: function (oEvent) {
        this.byId("dialog").close();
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
    });
  }
);
