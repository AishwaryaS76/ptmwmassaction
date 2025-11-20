sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/Input",
    "sap/m/ComboBox",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment",
    "sap/ui/core/message/Message",
    "sap/ui/core/library",
  ],
  function (
    Controller,
    Filter,
    FilterOperator,
    Input,
    ComboBox,
    MessageToast,
    MessageBox,
    Fragment,
    Message,
    coreLibrary
  ) {
    "use strict";
    return Controller.extend("ptmwmassaction.controller.Standby", {
      onInit: function () {
        this.getView().setBusy(true);
        this._oMessageManager = sap.ui.getCore().getMessageManager();
        var oMessageModel = this._oMessageManager.getMessageModel();
        this.getView().setModel(oMessageModel, "message");
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        this.byId("StandByTable").addStyleClass("customTableTitleColor");

        oRouter
          .getRoute("TargetStandby")
          .attachPatternMatched(this._onRouteMatched, this);
      },

      onSearchActionTable: function () {
        this._onRouteMatched();
      },

      getTimeZoneFreeDate: function (dateString) {
        const dateObj = new Date(dateString);
        const tzoffset = dateObj.getTimezoneOffset() * 60000; //offset in milliseconds
        const withoutTimezone = new Date(dateObj.valueOf() - tzoffset);
        // .toISOString()
        // .slice(0, -1);
        return withoutTimezone;
      },

      _onRouteMatched: function (oEvent) {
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
          oStartDate,
          oEndDate
        )
          .then((aResults) => {
            let aFinalData = [];
            aResults.forEach(function (arrResultObj) {
              let oResultsData = arrResultObj.results,
                aOPSetData = oResultsData.flatMap(
                  (item) => item.St_OPSet01 || []
                );

              let aTempFinalData = JSON.parse(
                JSON.stringify(aOPSetData[0].results)
              );
              aTempFinalData.forEach(function (dataObj) {
                aFinalData.push(dataObj);
              });
            });
            // let oResultsData = aResults[0].results,
            //   aOPSetData = oResultsData.flatMap(
            //     (item) => item.St_OPSet01 || []
            //   ),
            //   aFinalData = JSON.parse(JSON.stringify(aOPSetData[0].results));

            aFinalData = this.mergeArraysByKeyIgnoreLeadingZeros(
              aFinalData,
              aData,
              "Pernr",
              ["EmplName"]
            );
            // console.log(aOPSetData);
            console.log("All entities loaded:", aFinalData);

            // let oStartDate = new Date("05/01/2025"),
            //     oEndDate = new Date("05/31/2025");

            let loopDate = new Date(dtStartDate);
            const diffInMs = new Date(oEndDate) - new Date(oStartDate);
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
                oEndDate.toISOString().split("T")[0]
              ) {
                oTempSingleEmpData[fnFormatDate(loopDate)] =
                  fnFindStdValueByDate(
                    aFinalData,
                    "Date",
                    loopDate,
                    "StdValue",
                    aData[index].Pernr
                  );
                let nextDate = loopDate.setDate(loopDate.getDate() + 1);
                loopDate = new Date(nextDate);
              }

              aFinalTransposedData.push(oTempSingleEmpData);
            }

            let oStandByModel = new sap.ui.model.json.JSONModel(
              aFinalTransposedData
            );
            oStandByModel.setSizeLimit(25000);
            this.getView().setModel(oStandByModel, "StandByModel");

            var aFinalDataCopy = JSON.parse(
              JSON.stringify(aFinalTransposedData)
            );

            let oStandByModel_Old = new sap.ui.model.json.JSONModel(
              aFinalDataCopy
            );
            oStandByModel_Old.setSizeLimit(25000);
            this.getView().setModel(oStandByModel_Old, "StandByModel_Old");

            if (aFinalTransposedData.length === 0) {
              return;
            }
            let oTable = this.byId("StandByTable");

            let oTableCreationSampleData = aFinalTransposedData[0];
            let aKeys = Object.keys(oTableCreationSampleData);
            //oTable.setVisibleRowCount(aFinalTransposedData.length);
            oTable.setVisibleRowCount(7);

            oTable.destroyColumns();
            oTable.setTitle("Standby (" + aFinalTransposedData.length + ")");
            for (let tableIndex = 0; tableIndex < aKeys.length; tableIndex++) {
              let sKey = aKeys[tableIndex],
                oTableColumn;
              if (tableIndex > 1) {
                let sLabel1Text = new Date(sKey).toLocaleDateString("en-US", {
                  weekday: "short",
                });
                //let sLabel2Text = new Date(sKey).getDate().toString().length < 2 ? '0' + new Date(sKey).getDate() : new Date(sKey).getDate();
                let sLabel2Text = new Date(sKey).getDate();
                oTableColumn = new sap.ui.table.Column({
                  multiLabels: [
                    new sap.m.Label({ text: sLabel1Text }),
                    new sap.m.Label({ text: sLabel2Text }),
                  ],
                  template: new sap.m.Input({
                    value: "{StandByModel>" + sKey + "}",
                    name: "{StandByModel>EmplName}",
                    class: "myCustomClass",
                    maxLength: 1,
                    id: "inp" + sKey.replace("-", "").replace("-", ""),
                    valueLiveUpdate: true,
                    change: function (oEvent) {
                      // Model is automatically updated via binding
                      // Add any additional logic here
                      console.log(oEvent);
                    },
                    width: "4rem",
                  }),
                  minWidth: 90, // important
                  autoResizable: true,
                  resizable: true,
                });
              } else {
                let oStaticField = {
                  Pernr: "Employee No",
                  EmplName: "Employee Name",
                };
                let sLabelText = oStaticField[sKey];
                oTableColumn = new sap.ui.table.Column({
                  label: new sap.m.Label({ text: sLabelText }),
                  template: new sap.m.Text({
                    text: "{StandByModel>" + sKey + "}",
                    data: sKey,
                  }),
                  width: sLabelText === "Employee No" ? "7rem" : "15rem" // important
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
            // Use setTimeout to ensure all cells are rendered
            setTimeout(function () {
              var iRowCount = oTable.getBinding("rows").getLength();
              var aColumns = oTable.getColumns();

              for (var i = 0; i < iRowCount; i++) {
                aColumns.forEach(function (oColumn, j) {
                  try {
                    var oCell = oTable.getCellControl(i, j);
                    if (
                      oCell &&
                      oCell.isA("sap.m.InputBase") &&
                    (oCell.getValue() === "Y" || oCell.getValue() === "y") 
                    ) {
                      //oCell.setEditable(false);
                      oCell.setValueState(sap.ui.core.ValueState.Warning);
                      oCell.setShowValueStateMessage(false);
                      oCell.addStyleClass("non-editable-cell");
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
      tableRowsUpdated: function (oEvent) {
        var oTable = this.byId("StandByTable");
        var oColumns = oTable.getColumns();
        for (let index = 0; index < oColumns.length; index++) {
          const oColumn = oColumns[index];
          if (oColumn) oColumn.autoResizeColumn(index);
        }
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
      _applyGrayClass: function (oTable) {
        oTable.getColumns().forEach(function (oColumn) {
          // Apply a custom class to each cell in the frozen columns
          oColumn.getTemplate().addStyleClass("frozenColumnGray");
          oColumn.getLabel().addStyleClass("columnHeaderBold");

          //oColumn.getTemplate().addStyleClass("columnHeaderGray");
        });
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
                new Filter("Mode", FilterOperator.EQ, "SB"),
                new Filter("Begda", FilterOperator.EQ, dateFrom),
                new Filter("Endda", FilterOperator.EQ, dateTo),
              ],
              urlParameters: {
                $expand: "St_OPSet01",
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
      onBackPress: function (oEvent) {
        this.byId("StandByTable").destroyColumns();
        this.byId("StandByTable").setTitle("Standby (0)");
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        oRouter.navTo("TargetEmployeeList");
      },
      onDateFromChange: function (oEvent) {
        // var oDateFromPicker = this.byId("dpFromDate");
        // var oDateToPicker = this.byId("dpToDate");

        // // Get the selected date
        // var oSelectedDate = oDateFromPicker.getDateValue();

        // if (oSelectedDate) {
        //   // Enable the dateTo picker
        //   oDateToPicker.setEnabled(true);

        //   // Create min and max dates
        //   var oMinDate = new Date(oSelectedDate);
        //   var oMaxDate = new Date(oSelectedDate);
        //   oMaxDate.setDate(oMaxDate.getDate() + 13); // 14 days after selected date

        //   // Set constraints
        //   oDateToPicker.setMinDate(oMinDate);
        //   oDateToPicker.setMaxDate(oMaxDate);

        //   // Reset any existing value that might be outside the new range
        //   var oCurrentToDate = oDateToPicker.getDateValue();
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
      onSavePress: function (oEvent) {
        var that = this;

        that._oMessageManager.removeAllMessages();
        that._ErrorFound = false;
        this.getView().setBusy(true);
        var fnGetDataGroupedByPernr = function getGroupedDeltaRecords(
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

          newArray.forEach((newItem) => {
            const oldItem = oldArray.find((old) =>
              staticKeys.every((k) => old[k] === newItem[k])
            );
            if (!oldItem) return;

            Object.keys(newItem).forEach((key) => {
              if (!staticKeys.includes(key)) {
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
                    StdValue: newVal == "y"? "Y":newVal,
                  });
                }
              }
            });
          });

          // Convert map to desired structure
          const result = Array.from(groupedMap.entries()).map(
            ([pr, records]) => ({
              Pernr: pr.replace(/^0+/, ""),
              Mode: "SB",
              St_OPSet01: records,
            })
          );

          return result;
        };

        var oNewJModel = this.getView().getModel("StandByModel");
        var aNewData = oNewJModel.getData();
        let isNotValid = false;

        for (let v = 0; v < aNewData.length; v++) {
          let arrDataCheck = Object.values(aNewData[v]);
          that._ErrorFound = that.validateConsecutiveData(arrDataCheck, 14);
          if (that._ErrorFound) {
            isNotValid = true;
            that._ErrorFound = true;
            var oMessage = new Message({
              message: "More than 14 consecutive Standby values not allowed for Pernr " + arrDataCheck[0],
              type: coreLibrary.MessageType.Error,
              target: "/Dummy",
              processor: that.getView().getModel(),
            });
            that._oMessageManager.addMessages(oMessage);
            this.getView().setBusy(false);
            break;
            // that.getView().setBusy(false);
          }
        }
        if (isNotValid || that._ErrorFound) {
          this.getView().setBusy(false);
          return;
        }

        //  if(isNotValid){
        //   continue;
        // }
        var oOldJModel = this.getView().getModel("StandByModel_Old");
        var aOldData = oOldJModel.getData();
        var aFinalPostData = fnGetDataGroupedByPernr(aOldData, aNewData);
        var fnPostAllData = function postAllAndWait(oModel, sEntitySetPath, payloadArray) {
          const postPromises = payloadArray.map((payload) => {
            return new Promise((resolve, reject) => {
              oModel.create(sEntitySetPath, payload, {
                success: function (data, response) {
                  var resultMessages = (data && data.St_OPSet01 && data.St_OPSet01.results) || [];
                  var hasErrors = false;
                  for (var i = 0; i < resultMessages.length; i++) {
                    if (resultMessages[i] && resultMessages[i].Type === "E") {
                      hasErrors = true;
                      var oMessage = new Message({
                        message: resultMessages[i].Message || "Backend error",
                        type: coreLibrary.MessageType.Error,
                        target: "/Dummy",
                        processor: that.getView().getModel()
                      });
                      that._oMessageManager.addMessages(oMessage);
                    }
                  }
                  if (hasErrors) {
                    that._ErrorFound = true;
                    // Reject instead of resolve when errors exist
                    return reject(new Error("Backend returned error messages"));
                  }
                  //  Only resolve when no errors at all
                  resolve(data);
                },
                error: function (err) {
                  that._ErrorFound = true;
                  reject(err);
                }
              });
            });
          });
          return Promise.all(postPromises);
        };
        fnPostAllData(
          this.getOwnerComponent().getModel(),
          "/Standy_headerSet",
          aFinalPostData
        )
          .then(function (oResponse) {
            //MessageToast.show("Success");
            if (!that._ErrorFound) {
              MessageBox.show("The data has been successfully saved", {
                icon: MessageBox.Icon.INFORMATION,
                onClose: function (oAction) {
                  if (!that._ErrorFound) {
                    that.onBackPress();
                  }
                },
              });
            };

            oOldJModel.setData(JSON.parse(JSON.stringify(aNewData)));
            that.getView().setBusy(false);
          })
          .catch(function (oError) {
            console.log("Error During Post" + oError);
            //MessageBox.error("Error During Post" + oError);
            that.getView().setBusy(false);
          });
      },
      validateConsecutiveData: function (aData, threshold) {
        console.log(aData);

        let count = 0;
        for (let val of aData) {
          if (val === "Y" || val === "y") {
            count++;
            if (count > threshold) {
              return true; // Invalid: more than 14 consecutive 'Y'
            }
          } else {
            count = 0; // reset count if not 'Y'
          }
        }
        return false;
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
            var tableModel = that.getView().getModel("StandByModel");
            var tableData = tableModel.getData();
            if ($(this).prop("id").indexOf("inp") > -1) {
              $(this).val(draggedValue);

              var dataPernr = $(this).prop("name");
              var dataDate = $(this).prop("id");
              dataDate = dataDate.split("-")[0].replace("inp", "");
              // console.log(dataDate);
              // console.log(dataPernr);
              for (var i = 0; i < tableData.length; i++) {
                if (tableData[i].EmplName == dataPernr) {
                  var arrObjKeys = Object.keys(tableData[i]);
                  for (var j = 0; j < arrObjKeys.length; j++) {
                    if (
                      arrObjKeys[j].replace("-", "").replace("-", "") ==
                      dataDate
                    ) {
                      tableData[i][arrObjKeys[j]] = draggedValue;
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
