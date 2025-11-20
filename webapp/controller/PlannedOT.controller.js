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
    return Controller.extend("ptmwmassaction.controller.PlannedOT", {
      onInit: function () {
        this.getView().setBusy(true);
        this._oMessageManager = sap.ui.getCore().getMessageManager();
        var oMessageModel = this._oMessageManager.getMessageModel();
        this.getView().setModel(oMessageModel, "message");
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        this.byId("PlannedOTable").addStyleClass("customTableTitleColor");

        oRouter
          .getRoute("TargetPlannedOT")
          .attachPatternMatched(this._onRouteMatched, this);
      },
      onBackPress: function (evt) {
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        oRouter.navTo("TargetEmployeeList");
      },
      _onRouteMatched: function (oEvent) {
        //Messaging.removeAllMessages();
        let oSuperUserModel = this.getOwnerComponent().getModel("SuperUserModel");
        this._IsSuperUser = oSuperUserModel.getData().IsSuperUser;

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

          let getOffsetDate = function(yourDate){
            let offset = yourDate.getTimezoneOffset()
            yourDate = new Date(yourDate.getTime() - (offset*60*1000))
            return yourDate;
          }

          oStartDate = getOffsetDate(oStartDate);
          oEndDate = getOffsetDate(oEndDate);
          dtStartDate = oStartDate.toISOString().split('T')[0];
          dtEndDate = oEndDate.toISOString().split('T')[0];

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
        // and Endda eq datetime'2025-05-31T00:00:00'&$expand=Overtime_OPSet01&$format=json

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
                  (item) => item.Overtime_OPSet01 || []
                );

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
              return match;
              //return match ? match[returnField] : "null";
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
                let matchedObj = fnFindStdValueByDate(
                  aFinalData,
                  "Date",
                  loopDate,
                  "Anzhl",
                  aData[index].Pernr
                );
                oTempSingleEmpData[fnFormatDate(loopDate)] = parseFloat(
                  matchedObj?.Anzhl
                ).toFixed(2);
                //oTempSingleEmpData.Reason = matchedObj?.Reason;

                let nextDate = loopDate.setDate(loopDate.getDate() + 1);
                loopDate = new Date(nextDate);
              }

              aFinalTransposedData.push(oTempSingleEmpData);
            }

            let oPlannedOTModel = new sap.ui.model.json.JSONModel(
              aFinalTransposedData
            );
            oPlannedOTModel.setSizeLimit(25000);
            this.getView().setModel(oPlannedOTModel, "PlannedOTModel");

            var aFinalDataCopy = JSON.parse(
              JSON.stringify(aFinalTransposedData)
            );

            let oPlannedOTModel_Old = new sap.ui.model.json.JSONModel(
              aFinalDataCopy
            );
            oPlannedOTModel_Old.setSizeLimit(25000);
            this.getView().setModel(oPlannedOTModel_Old, "PlannedOTModel_Old");

            if (aFinalTransposedData.length === 0) {
              return;
            }
            let oTable = this.byId("PlannedOTable");

            let oTableCreationSampleData = aFinalTransposedData[0];
            let aKeys = Object.keys(oTableCreationSampleData);
           
            //oTable.setVisibleRowCount(aFinalTransposedData.length);
            oTable.setVisibleRowCount(7);
            oTable.destroyColumns();
            oTable.setTitle("Planned Overtime (" + aFinalTransposedData.length +")");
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
                  hAlign: "Center",
                  template: new sap.m.Input({
                    value: "{PlannedOTModel>" + sKey + "}",
                    name: "{PlannedOTModel>EmplName}",
                    id: "inpOT" + sKey.replace("-", "").replace("-", ""),
                   width: "4rem"
                  }),
                  minWidth: 90, // important
                  autoResizable: true,
                  resizable: true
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
                    text: "{PlannedOTModel>" + sKey + "}",
                    data: sKey
                  }),
                  width: sLabelText === "Employee No" ? "7rem" : "15rem" // important
                });
              }
              oTable.addColumn(oTableColumn);
              if (tableIndex < 2) {
                this._applyGrayClass(oTable);
              }
            }
           oTable.setWidth("auto");
            sap.ui.getCore().applyChanges();
            setTimeout(function () {
              oTable.setFixedColumnCount(2); // Freeze first 2 columns only after rendering
            }, 200);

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
                    (oCell.getValue() > 0) 
                    ) {
                      //oCell.setEditable(false);
                      let cellIDateValue = oCell.getId().replace('inpOT','').slice(0,8);
                      let IsSprps = '';
                      for(var j=0;j<aFinalData.length;j++){
                        let obj = aFinalData[j];
                        let dateComponents = obj.Date.split('T')[0].split('-');
                        let recreateDate = [dateComponents[1],dateComponents[2],dateComponents[0]].join('');

                        if(recreateDate == cellIDateValue && oCell.getName() == obj.EmplName && obj.Sprps == 'X'){
                          oCell.setValueState(sap.ui.core.ValueState.Warning);
                          oCell.setShowValueStateMessage(false);
                          oCell.addStyleClass("non-editable-cell");
                          break;

                        }
                        
                      }
                      
                    }
                  } catch (e) {
                    // Handle error or skip
                  }
                });
              }
            }, 1000);
            
            //oTable.setEnableColumnFreeze(true);
          this.getView().setBusy(false);
           }).catch((err) => {
            console.error("Error fetching entities:", err);
            this.getView().setBusy(false);
          });
          
        var oTable = this.byId("PlannedOTable");
        oTable.attachEvent("rowsUpdated", function () {
          var iCount = oTable.getBinding("rows").getLength();
          oTable.setTitle("Planned Overtime (" + iCount + ")");
          var iRowCount = oTable.getBinding("rows").getLength();
          var aColumns = oTable.getColumns();

          for (var i = 0; i < iRowCount; i++) {
            aColumns.forEach(function (oColumn, j) {
              try {
                var oCell = oTable.getCellControl(i, j);
                if (
                  oCell &&
                  oCell.isA("sap.m.InputBase") &&
                  oCell.getValue() === "Y"
                ) {
                  oCell.addStyleClass("non-editable-cell");
                }
              } catch (e) {
                // Handle error or skip
              }
            });
          }
        });
      },
       tableRowsUpdated: function(oEvent){
        var oTable = this.byId("PlannedOTable");
        var oColumns = oTable.getColumns();
        for (let index = 0; index < oColumns.length; index++) {
          const oColumn = oColumns[index];
          if(oColumn) oColumn.autoResizeColumn(index);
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
                new Filter("Mode", FilterOperator.EQ, "OT"),
                new Filter("Begda", FilterOperator.EQ, dateFrom),
                new Filter("Endda", FilterOperator.EQ, dateTo),
              ],
              urlParameters: {
                $expand: "Overtime_OPSet01",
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
      _applyGrayClass: function (oTable) {
        oTable.getColumns().forEach(function (oColumn) {
          // Apply a custom class to each cell in the frozen columns
          oColumn.getTemplate().addStyleClass("frozenColumnGray");
          oColumn.getLabel().addStyleClass("columnHeaderBold");
          
          //oColumn.getTemplate().addStyleClass("columnHeaderGray");
        });
      },
      fnGetDataGroupedByPernr: function (oldArray, newArray) {
        var that = this;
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
                  Anzhl: newVal,
                  UserType: "L",
                });
              }
            }
          });
        });

        // Convert map to desired structure
        const result = Array.from(groupedMap.entries()).map(
          ([pr, records]) => ({
            Pernr: pr.replace(/^0+/, ""),
            Mode: "OT",
            Overtime_OPSet01: records,
          })
        );

        return result;
      },
      onBackPress: function (oEvent) {
        this.byId("PlannedOTable").destroyColumns();
        this.byId("dpFromDate").setValue("");
        this.byId("dpToDate").setValue("");
        let oRouter = sap.ui.core.UIComponent.getRouterFor(this);
        oRouter.navTo("TargetEmployeeList");
      },
      openPlannedOTConfirmDialog: function (oEvent) {
        var oSource = oEvent.getSource();
        this._oSourceInput = oSource; // Store reference to the calling input

        // Load fragment if not exists
        if (!this._oPlannedOTDialog) {
          Fragment.load({
            id: this.getView().getId(),
            name: "ptmwmassaction.view.PlannedOTConfirmDialog",
            controller: this,
          }).then(
            function (oDialog) {
              this._oPlannedOTDialog = oDialog;
              this.getView().addDependent(this._oPlannedOTDialog);

              this._loadPlannedOTDialogData();

              //this._loadF4Data();

              this._oPlannedOTDialog.open();
            }.bind(this)
          );
        } else {
          //this._loadF4Data();
          this._loadPlannedOTDialogData();
          this._oPlannedOTDialog.open();
        }
      },
      onCloseDialog: function () {
        this._oPlannedOTDialog.close();
      },
      _loadPlannedOTDialogData: function () {
        var aPlannedOTModelData = this.getView()
          .getModel("PlannedOTModel")
          .getData();
        var oNewJModel = this.getView().getModel("PlannedOTModel");
        var aNewData = oNewJModel.getData();

        var oOldJModel = this.getView().getModel("PlannedOTModel_Old");
        var aOldData = oOldJModel.getData();

        var aFinalPostData = this.fnGetDataGroupedByPernr(aOldData, aNewData);

        var aPlannedOTDialogData = [];
        var that = this;
        var aData = this.getOwnerComponent().getModel("EmpModel").getData();

        aFinalPostData.forEach(function (objFinalData) {
          let arrEachFinalData = objFinalData.Overtime_OPSet01;

          arrEachFinalData.forEach(function (objPlnOTData) {
            const foundObject = aData.find(
              (obj) =>
                obj.Pernr.replace(/^0+/, "") ===
                objPlnOTData.Pernr.replace(/^0+/, "")
            );

            const nameValue = foundObject ? foundObject.EmplName : "";
            objPlnOTData.EmplName = nameValue;
            objPlnOTData.Date = objPlnOTData.Date.toISOString().split("T")[0];
            objPlnOTData.Reason = "";
            objPlnOTData.CellId = objPlnOTData.Pernr + "::" + objPlnOTData.Date;
            aPlannedOTDialogData.push(objPlnOTData);
          });
        });

        console.log(aPlannedOTDialogData);
        // Set initial model with empty data
        var oPTDialogModel = new sap.ui.model.json.JSONModel();
        oPTDialogModel.setSizeLimit(25000);
        oPTDialogModel.setData({ items: aPlannedOTDialogData });
        that.getView().setModel(oPTDialogModel, "plannedOTDialogModel");
      },
      onSavePress: function (oEvent) {
        var that = this;
        that.openPlannedOTConfirmDialog(oEvent);

        return;
      },
      onConfirm: function () {
        this.getView().setBusy(true);
        var that = this;

        var oNewJModel = this.getView().getModel("PlannedOTModel");
        var aNewData = oNewJModel.getData();

        var oOldJModel = this.getView().getModel("PlannedOTModel_Old");
        var aOldData = oOldJModel.getData();

        var aFinalPostData = this.fnGetDataGroupedByPernr(aOldData, aNewData);
        var oPTDialogData = this.getView()
          .getModel("plannedOTDialogModel")
          .getData();
        let isMissingReason = false;
        for (var i = 0; i < oPTDialogData.items.length; i++) {
          if (!oPTDialogData.items[i].Reason) {
            sap.m.MessageBox.error(
              "Missing Reason field, please enter value to proceed."
            );
            isMissingReason = true;
            break;
          }
        }
        if (isMissingReason) {
          this.getView().setBusy(false);
          return;
        }
        aFinalPostData = this.updateReasonText(aFinalPostData, oPTDialogData);
        aFinalPostData = this.updateUserType(aFinalPostData);


        var fnPostAllData = function postAllAndWait(
          oModel,
          sEntitySetPath,
          payloadArray
        ) {
          const postPromises = payloadArray.map((payload) => {
            return new Promise((resolve, reject) => {
              oModel.create(sEntitySetPath, payload, {
                success: function (data, response) {
                  resolve(data);
                  var resultMessages = data?.Overtime_OPSet01?.results;
                  for (var i = 0; i < resultMessages.length; i++) {
                    if (resultMessages[i]?.Type == "E") {
                      var oMessage = new Message({
                        message: resultMessages[i]?.Message,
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
            MessageBox.show("Record updated successfully", {
              icon: MessageBox.Icon.INFORMATION,
              onClose: function (oAction) {
                if (!that._ErrorFound) {
                  that.onBackPress();
                }
              },
            });
            oOldJModel.setData(JSON.parse(JSON.stringify(aNewData)));
            that.getView().setBusy(false);
          })
          .catch(function (oError) {
            console.log("Error During Post" + oError);
            //MessageBox.error("Error During Post" + oError);
            that.getView().setBusy(false);
          });
      },
      updateReasonText: function (arrFinal, arrCompare) {
        let normalizeDate = function (dateStr) {
          const [month, day, year] = dateStr.split("-");
          return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
        };
        arrFinal.forEach((finalItem) => {
          finalItem.Overtime_OPSet01.forEach((overtime) => {
            // Find matching item in arrCompare
            const compareItem = arrCompare.items.find(
              (item) =>
                item.Pernr === overtime.Pernr &&
                item.Date === overtime.Date.toISOString().split("T")[0]
            );

            // If found, add Reason
            if (compareItem) {
              overtime.Reason = compareItem.Reason;
            }
          });
        });

        return arrFinal;
      },
      updateUserType:function(arrFinal){
        let sUserType = this._IsSuperUser == true ? "C": "L";
        arrFinal.forEach((finalItem) => {
          finalItem.Overtime_OPSet01.forEach((overtime) => {
            overtime.UserType = sUserType;
          });
        });
        return arrFinal;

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
          var tableModel = that.getView().getModel("PlannedOTModel");
          var tableData = [];
          if (tableModel) {
            tableData = tableModel.getData();
          } else {
            return;
          }
          if (isDragging) {
            if ($(this).prop("id").indexOf("inpOT") > -1) {
              $(this).val(draggedValue);

              var dataPernr = $(this).prop("name");
              var dataDate = $(this).prop("id");
              dataDate = dataDate.split("-")[0].replace("inpOT", "");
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
            } else if ($(this).prop("id").indexOf("reasonField") > -1) {
              var oPTDialogModel = that
                .getView()
                .getModel("plannedOTDialogModel");
              var aPTDialogData = [];
              if (oPTDialogModel.getData().items) {
                aPTDialogData = oPTDialogModel.getData().items;
              }
              console.log(aPTDialogData);
              $(this).val(draggedValue);
              let targetData = $(this).prop("name").split("::");
              let targetPernr = targetData[0];
              let targetDate = targetData[1];

              for (var i = 0; i < aPTDialogData.length; i++) {
                let oPTDialogObj = aPTDialogData[i];
                if (
                  oPTDialogObj.Pernr == targetPernr &&
                  oPTDialogObj.Date == targetDate
                ) {
                  aPTDialogData[i].Reason = draggedValue;
                }
              }

              oPTDialogModel.setData({ items: aPTDialogData });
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
      getTimeZoneFreeDate: function (dateString) {
        const dateObj = new Date(dateString);
        const tzoffset = dateObj.getTimezoneOffset() * 60000; //offset in milliseconds
        const withoutTimezone = new Date(dateObj.valueOf() - tzoffset);
        // .toISOString()
        // .slice(0, -1);
        return withoutTimezone;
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
    });
  }
);
